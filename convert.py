import bpy
import sys
import os

def print_progress(progress, message):
    print(f"PROGRESS:{progress}:{message}")
    sys.stdout.flush()

def convert_blend_to_glb(input_path, output_path):
    try:
        print_progress(10, "Preparando ambiente Blender...")
        # Ensure the output directory exists
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        
        print_progress(30, f"Lendo arquivo: {os.path.basename(input_path)}")
        # Note: In background mode with input file provided in command line, 
        # Blender already loads the file. But we can be explicit if needed.
        
        print_progress(60, "Processando malhas e materiais...")
        # Export settings for optimization
        bpy.ops.export_scene.gltf(
            filepath=output_path,
            export_format='GLB',
            export_apply=True, # Apply modifiers
            export_animations=True,
            export_mesh_utils=True,
            export_skins=True,
            export_morph=True,
            export_cameras=False,
            export_lights=False,
        )
        print_progress(100, "Conversão finalizada com sucesso!")
        return True
    except Exception as e:
        print(f"ERROR: {str(e)}")
        return False

if __name__ == "__main__":
    # Blender passes arguments after "--"
    argv = sys.argv
    if "--" in argv:
        args = argv[argv.index("--") + 1:]
        if len(args) >= 2:
            input_file = args[0]
            output_file = args[1]
            convert_blend_to_glb(input_file, output_file)
        else:
            print("Usage: blender --background --python convert.py -- <input.blend> <output.glb>")
    else:
        print("No arguments provided to script.")
