import os
from PIL import Image

def remove_background(input_path, image_id):
    """Remove background using rembg library"""
    try:
        # Try to import rembg
        try:
            from rembg import remove
            
            # Read input image
            with open(input_path, 'rb') as input_file:
                input_data = input_file.read()
            
            # Remove background
            output_data = remove(input_data)
            
            # Save output
            output_path = os.path.join('processed', f"{image_id}_no_bg.png")
            with open(output_path, 'wb') as output_file:
                output_file.write(output_data)
            
            return output_path
            
        except ImportError:
            # Fallback: create a simple mask-based background removal
            print("rembg not available, using fallback method")
            return remove_background_fallback(input_path, image_id)
        
    except Exception as e:
        # Fallback to simple background removal
        print(f"rembg failed: {e}, using fallback method")
        return remove_background_fallback(input_path, image_id)

def remove_background_fallback(input_path, image_id):
    """Fallback background removal using edge detection"""
    try:
        with Image.open(input_path) as img:
            # Convert to RGBA
            img = img.convert('RGBA')
            
            # Simple edge-based mask (this is a basic implementation)
            # In production, you would use more sophisticated algorithms
            import numpy as np
            
            # Convert to numpy array
            data = np.array(img)
            
            # Create a simple mask based on color similarity to corners
            # This is a very basic approach - rembg would be much better
            height, width = data.shape[:2]
            
            # Sample corner colors
            corner_colors = [
                data[0, 0][:3],           # top-left
                data[0, width-1][:3],     # top-right
                data[height-1, 0][:3],    # bottom-left
                data[height-1, width-1][:3]  # bottom-right
            ]
            
            # Calculate average corner color
            avg_bg_color = np.mean(corner_colors, axis=0)
            
            # Create mask based on color distance from background
            color_diff = np.sqrt(np.sum((data[:, :, :3] - avg_bg_color) ** 2, axis=2))
            threshold = 50  # Adjust this value as needed
            
            # Set alpha channel based on color difference
            mask = color_diff > threshold
            data[:, :, 3] = mask * 255
            
            # Create new image with transparency
            result = Image.fromarray(data, 'RGBA')
            
            # Save result
            output_path = os.path.join('processed', f"{image_id}_no_bg.png")
            result.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Background removal failed: {str(e)}")

def remove_background_api(input_path, image_id):
    """Remove background using remove.bg API (cloud-based)"""
    try:
        import requests
        
        api_key = os.getenv("REMOVE_BG_API_KEY")
        if not api_key:
            raise Exception("Remove.bg API key not found in environment variables")
        
        # Prepare the request
        with open(input_path, 'rb') as image_file:
            response = requests.post(
                'https://api.remove.bg/v1.0/removebg',
                files={'image_file': image_file},
                data={'size': 'auto'},
                headers={'X-Api-Key': api_key},
                timeout=30
            )
        
        if response.status_code == requests.codes.ok:
            # Save the result
            output_path = os.path.join('processed', f"{image_id}_no_bg.png")
            with open(output_path, 'wb') as out_file:
                out_file.write(response.content)
            return output_path
        else:
            raise Exception(f"Remove.bg API error: {response.status_code}")
            
    except Exception as e:
        # Fallback to local method
        return remove_background_fallback(input_path, image_id)
