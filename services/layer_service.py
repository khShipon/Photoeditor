"""Service for handling layer operations on images"""

from PIL import Image, ImageDraw, ImageFont
import os
import uuid

def apply_layer_positioning(input_path, layers, image_id):
    """Apply layer positioning to image (e.g., text overlays at specific positions)"""
    try:
        with Image.open(input_path) as img:
            # Convert to RGBA if needed to support transparency
            if img.mode != 'RGBA':
                img = img.convert('RGBA')
            
            # Create a copy to draw on
            result = img.copy()
            
            # Process each layer
            for layer in layers:
                if layer.get('type') == 'text' and layer.get('visible', True):
                    # Get text layer data
                    text_data = layer.get('data', {})
                    text = text_data.get('text', '')
                    x = text_data.get('x', 50)  # Percentage
                    y = text_data.get('y', 50)  # Percentage
                    font_size = text_data.get('fontSize', 16)
                    color = text_data.get('color', '#000000')
                    
                    if text:
                        # Calculate position in pixels
                        img_width, img_height = result.size
                        pos_x = int((x / 100) * img_width)
                        pos_y = int((y / 100) * img_height)
                        
                        # Create a transparent overlay for text
                        txt_overlay = Image.new('RGBA', result.size, (255, 255, 255, 0))
                        draw = ImageDraw.Draw(txt_overlay)
                        
                        # Try to use a better font if available
                        try:
                            font = ImageFont.truetype('arial.ttf', font_size)
                        except:
                            font = ImageFont.load_default()
                        
                        # Draw text
                        draw.text((pos_x, pos_y), text, fill=color, font=font)
                        
                        # Composite the text overlay onto the image
                        result = Image.alpha_composite(result, txt_overlay)
            
            # Save the result
            processed_dir = os.path.abspath('processed')
            os.makedirs(processed_dir, exist_ok=True)
            output_path = os.path.join(processed_dir, f"{image_id}_layered.png")
            result.convert('RGB').save(output_path, 'PNG')
            
            return output_path
    except Exception as e:
        raise Exception(f"Layer positioning failed: {str(e)}")
