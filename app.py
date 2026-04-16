import os
import uuid
import subprocess
import threading
from flask import Flask, request, jsonify, send_from_directory
from werkzeug.utils import secure_filename

# Use absolute path for static folder to avoid issues in different environments
base_dir = os.path.abspath(os.path.dirname(__file__))
static_dir = os.path.join(base_dir, 'dist')

# Set static_url_path to '/' to serve assets from the root
app = Flask(__name__, static_folder=static_dir, static_url_path='/')

# Configuration
UPLOAD_FOLDER = os.path.join(base_dir, 'uploads')
OUTPUT_FOLDER = os.path.join(base_dir, 'outputs')
ALLOWED_EXTENSIONS = {'blend'}

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB limit

# Ensure directories exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

# Task storage (in-memory for simplicity, use Redis/DB for production)
tasks = {}

@app.route('/api/health')
def health():
    static_exists = os.path.exists(app.static_folder)
    index_exists = os.path.exists(os.path.join(app.static_folder, 'index.html')) if static_exists else False
    return jsonify({
        "status": "ok",
        "static_folder": app.static_folder,
        "static_exists": static_exists,
        "index_exists": index_exists,
        "files": os.listdir(app.static_folder) if static_exists else []
    })

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def process_conversion(task_id, input_path, output_path):
    tasks[task_id]['status'] = 'processing'
    tasks[task_id]['progress'] = 0
    tasks[task_id]['logs'] = []
    
    try:
        command = [
            'blender',
            '--background',
            input_path,
            '--python', 'convert.py',
            '--',
            input_path,
            output_path
        ]
        
        process = subprocess.Popen(
            command,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT, # Merge stderr into stdout
            text=True,
            bufsize=1,
            universal_newlines=True
        )
        
        for line in process.stdout:
            line = line.strip()
            if line.startswith("PROGRESS:"):
                parts = line.split(":", 2)
                if len(parts) >= 3:
                    progress = int(parts[1])
                    message = parts[2]
                    tasks[task_id]['progress'] = progress
                    tasks[task_id]['logs'].append(message)
                    print(f"Task {task_id} Progress: {progress}% - {message}")
            elif line.startswith("ERROR:"):
                tasks[task_id]['error'] = line.replace("ERROR:", "").strip()
            
        process.wait()
        
        if process.returncode == 0:
            tasks[task_id]['status'] = 'done'
            tasks[task_id]['progress'] = 100
            tasks[task_id]['output_file'] = os.path.basename(output_path)
        else:
            tasks[task_id]['status'] = 'error'
            if 'error' not in tasks[task_id]:
                tasks[task_id]['error'] = "Blender process failed"
            
    except Exception as e:
        tasks[task_id]['status'] = 'error'
        tasks[task_id]['error'] = str(e)
        print(f"Task exception: {str(e)}")

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    # If a specific file is requested and exists, Flask's static_url_path='/' 
    # will handle it automatically for files in the static_folder.
    # This route handles the root and SPA fallbacks.
    
    if path == "" or not os.path.exists(os.path.join(app.static_folder, path)):
        index_path = os.path.join(app.static_folder, 'index.html')
        if os.path.exists(index_path):
            return send_from_directory(app.static_folder, 'index.html')
        return f"Frontend build (index.html) not found in {app.static_folder}", 404
    
    return send_from_directory(app.static_folder, path)

@app.route('/api/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    if file and allowed_file(file.filename):
        task_id = str(uuid.uuid4())
        filename = secure_filename(file.filename)
        input_path = os.path.join(app.config['UPLOAD_FOLDER'], f"{task_id}_{filename}")
        output_filename = f"{task_id}_{filename.rsplit('.', 1)[0]}.glb"
        output_path = os.path.join(app.config['OUTPUT_FOLDER'], output_filename)
        
        file.save(input_path)
        
        tasks[task_id] = {
            'status': 'pending',
            'filename': filename,
            'id': task_id
        }
        
        # Start background thread
        thread = threading.Thread(target=process_conversion, args=(task_id, input_path, output_path))
        thread.start()
        
        return jsonify({'task_id': task_id}), 202
    
    return jsonify({'error': 'File type not allowed'}), 400

@app.route('/api/status/<task_id>', methods=['GET'])
def get_status(task_id):
    task = tasks.get(task_id)
    if not task:
        return jsonify({'error': 'Task not found'}), 404
    
    return jsonify(task)

@app.route('/api/download/<task_id>', methods=['GET'])
def download_file(task_id):
    task = tasks.get(task_id)
    if not task or task['status'] != 'done':
        return jsonify({'error': 'File not ready or task not found'}), 404
    
    return send_from_directory(app.config['OUTPUT_FOLDER'], task['output_file'], as_attachment=True)

if __name__ == '__main__':
    # Use port 3000 for AI Studio compatibility
    app.run(host='0.0.0.0', port=3000, debug=True)
