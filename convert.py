import bpy
import sys
import os

def convert_blend_to_glb(input_path, output_path):
    # Clear existing mesh objects in the scene (optional, but good for clean export)
    # Actually, we want to export what's in the blend file, so we don't clear.
    
    try:
        # Ensure the output directory exists
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        
        # Export settings for optimization
        # We use glTF 2.0 export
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
            # Compression (requires Draco, which might not be in all Blender builds)
            # export_draco_mesh_compression_enable=True, 
        )
        print(f"Successfully converted {input_path} to {output_path}")
        return True
    except Exception as e:
        print(f"Error during conversion: {str(e)}")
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
