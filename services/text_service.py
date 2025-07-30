from PIL import Image, ImageDraw, ImageFont
import os

def add_text_overlay(input_path, text, x, y, font_size, color, font_style, image_id):
    """Add text overlay to image"""
    try:
        with Image.open(input_path) as img:
            # Create a copy to work with
            img_with_text = img.copy()
            
            # Create drawing context
            draw = ImageDraw.Draw(img_with_text)
            
            # Try to load the specified font, fallback to default
            try:
                font = get_font(font_style, font_size)
            except:
                # Fallback to default font
                try:
                    font = ImageFont.load_default()
                except:
                    font = None
            
            # Convert hex color to RGB
            if color.startswith('#'):
                color = tuple(int(color[i:i+2], 16) for i in (1, 3, 5))
            else:
                color = (0, 0, 0)  # Default to black
            
            # Add text to image
            if font:
                draw.text((x, y), text, fill=color, font=font)
            else:
                draw.text((x, y), text, fill=color)
            
            # Save image with text
            output_path = os.path.join('processed', f"{image_id}_with_text.png")
            img_with_text.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Text overlay failed: {str(e)}")

def get_font(font_style, font_size):
    """Get font object based on style and size"""
    try:
        # Common font paths for different systems
        font_paths = {
            'arial': [
                '/System/Library/Fonts/Arial.ttf',  # macOS
                '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',  # Linux
                'C:/Windows/Fonts/arial.ttf',  # Windows
                '/usr/share/fonts/TTF/arial.ttf',  # Some Linux distributions
            ],
            'helvetica': [
                '/System/Library/Fonts/Helvetica.ttc',  # macOS
                '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',  # Linux
                'C:/Windows/Fonts/arial.ttf',  # Windows (fallback)
            ],
            'times': [
                '/System/Library/Fonts/Times.ttc',  # macOS
                '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',  # Linux
                'C:/Windows/Fonts/times.ttf',  # Windows
            ],
            'courier': [
                '/System/Library/Fonts/Courier.ttc',  # macOS
                '/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf',  # Linux
                'C:/Windows/Fonts/cour.ttf',  # Windows
            ]
        }
        
        # Try to find the font
        style = font_style.lower()
        if style in font_paths:
            for path in font_paths[style]:
                if os.path.exists(path):
                    return ImageFont.truetype(path, font_size)
        
        # Fallback to default font
        return ImageFont.load_default()
        
    except Exception:
        return ImageFont.load_default()

def add_text_with_outline(input_path, text, x, y, font_size, text_color, outline_color, font_style, image_id):
    """Add text with outline to image"""
    try:
        with Image.open(input_path) as img:
            img_with_text = img.copy()
            draw = ImageDraw.Draw(img_with_text)
            
            # Get font
            try:
                font = get_font(font_style, font_size)
            except:
                font = ImageFont.load_default()
            
            # Convert colors
            if text_color.startswith('#'):
                text_color = tuple(int(text_color[i:i+2], 16) for i in (1, 3, 5))
            if outline_color.startswith('#'):
                outline_color = tuple(int(outline_color[i:i+2], 16) for i in (1, 3, 5))
            
            # Draw outline (draw text at slightly offset positions)
            outline_positions = [
                (x-1, y-1), (x, y-1), (x+1, y-1),
                (x-1, y), (x+1, y),
                (x-1, y+1), (x, y+1), (x+1, y+1)
            ]
            
            for pos in outline_positions:
                draw.text(pos, text, fill=outline_color, font=font)
            
            # Draw main text
            draw.text((x, y), text, fill=text_color, font=font)
            
            # Save image
            output_path = os.path.join('processed', f"{image_id}_text_outline.png")
            img_with_text.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Text with outline failed: {str(e)}")

def add_text_with_shadow(input_path, text, x, y, font_size, text_color, shadow_color, shadow_offset, font_style, image_id):
    """Add text with drop shadow to image"""
    try:
        with Image.open(input_path) as img:
            img_with_text = img.copy()
            draw = ImageDraw.Draw(img_with_text)
            
            # Get font
            try:
                font = get_font(font_style, font_size)
            except:
                font = ImageFont.load_default()
            
            # Convert colors
            if text_color.startswith('#'):
                text_color = tuple(int(text_color[i:i+2], 16) for i in (1, 3, 5))
            if shadow_color.startswith('#'):
                shadow_color = tuple(int(shadow_color[i:i+2], 16) for i in (1, 3, 5))
            
            # Draw shadow
            shadow_x = x + shadow_offset
            shadow_y = y + shadow_offset
            draw.text((shadow_x, shadow_y), text, fill=shadow_color, font=font)
            
            # Draw main text
            draw.text((x, y), text, fill=text_color, font=font)
            
            # Save image
            output_path = os.path.join('processed', f"{image_id}_text_shadow.png")
            img_with_text.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Text with shadow failed: {str(e)}")
