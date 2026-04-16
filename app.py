import os
import uuid
import subprocess
import threading
from flask import Flask, request, jsonify, send_from_directory
from werkzeug.utils import secure_filename

# Use absolute path for static folder to avoid issues in different environments
base_dir = os.path.abspath(os.path.dirname(__file__))
static_dir = os.path.join(base_dir, 'dist')

# static_url_path='' allows serving assets from the root (e.g., /assets/...)
app = Flask(__name__, static_folder=static_dir, static_url_path='')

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

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def process_conversion(task_id, input_path, output_path):
    tasks[task_id]['status'] = 'processing'
    
    try:
        # Command to run Blender in headless mode
        # Note: 'blender' must be in the PATH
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
            stderr=subprocess.PIPE,
            text=True
        )
        stdout, stderr = process.communicate()
        
        if process.returncode == 0:
            tasks[task_id]['status'] = 'done'
            tasks[task_id]['output_file'] = os.path.basename(output_path)
        else:
            tasks[task_id]['status'] = 'error'
            tasks[task_id]['error'] = stderr or stdout or "Unknown error during conversion"
            print(f"Conversion error: {tasks[task_id]['error']}")
            
    except Exception as e:
        tasks[task_id]['status'] = 'error'
        tasks[task_id]['error'] = str(e)
        print(f"Task exception: {str(e)}")

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    # If the path exists in the static folder, serve it
    if path != "" and os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    # Otherwise, serve index.html (standard SPA pattern)
    return send_from_directory(app.static_folder, 'index.html')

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
