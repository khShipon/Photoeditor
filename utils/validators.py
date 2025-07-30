import os
import mimetypes
from PIL import Image

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}
ALLOWED_MIME_TYPES = {'image/png', 'image/jpeg', 'image/jpg'}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB

def validate_image_file(file):
    """Validate uploaded image file"""
    try:
        # Check if file has a filename
        if not file.filename:
            return False
        
        # Check file extension
        filename = file.filename.lower()
        if not any(filename.endswith(f'.{ext}') for ext in ALLOWED_EXTENSIONS):
            return False
        
        # Check MIME type
        mime_type, _ = mimetypes.guess_type(filename)
        if mime_type not in ALLOWED_MIME_TYPES:
            return False
        
        # Try to open with PIL to validate it's a real image
        try:
            file.seek(0)
            with Image.open(file) as img:
                img.verify()  # Verify it's a valid image
            file.seek(0)  # Reset file pointer
            return True
        except Exception:
            return False
            
    except Exception:
        return False

def validate_coordinates(x, y, width, height, image_width, image_height):
    """Validate crop coordinates"""
    try:
        # Check if coordinates are valid numbers
        x, y, width, height = int(x), int(y), int(width), int(height)
        
        # Check if coordinates are within image bounds
        if x < 0 or y < 0 or width <= 0 or height <= 0:
            return False, "Coordinates must be positive"
        
        if x + width > image_width or y + height > image_height:
            return False, "Crop area extends beyond image boundaries"
        
        return True, "Valid coordinates"
        
    except (ValueError, TypeError):
        return False, "Coordinates must be valid numbers"

def validate_hex_color(color):
    """Validate hex color format"""
    try:
        if not color.startswith('#'):
            return False, "Color must start with #"
        
        if len(color) != 7:
            return False, "Color must be in #RRGGBB format"
        
        # Try to convert to RGB
        int(color[1:3], 16)  # Red
        int(color[3:5], 16)  # Green
        int(color[5:7], 16)  # Blue
        
        return True, "Valid hex color"
        
    except ValueError:
        return False, "Invalid hex color format"

def validate_enhancement_values(brightness=1.0, contrast=1.0, sharpness=1.0, saturation=1.0):
    """Validate image enhancement values"""
    try:
        values = {
            'brightness': float(brightness),
            'contrast': float(contrast),
            'sharpness': float(sharpness),
            'saturation': float(saturation)
        }
        
        # Check if values are within reasonable ranges
        for name, value in values.items():
            if value < 0.1 or value > 3.0:
                return False, f"{name} must be between 0.1 and 3.0"
        
        return True, "Valid enhancement values"
        
    except (ValueError, TypeError):
        return False, "Enhancement values must be valid numbers"

def validate_resize_dimensions(width, height, max_dimension=5000):
    """Validate resize dimensions"""
    try:
        if width is not None:
            width = int(width)
            if width <= 0 or width > max_dimension:
                return False, f"Width must be between 1 and {max_dimension}"
        
        if height is not None:
            height = int(height)
            if height <= 0 or height > max_dimension:
                return False, f"Height must be between 1 and {max_dimension}"
        
        if width is None and height is None:
            return False, "At least one dimension (width or height) must be provided"
        
        return True, "Valid dimensions"
        
    except (ValueError, TypeError):
        return False, "Dimensions must be valid numbers"

def validate_rotation_angle(angle):
    """Validate rotation angle"""
    try:
        angle = float(angle)
        # Normalize angle to 0-360 range
        angle = angle % 360
        return True, angle
        
    except (ValueError, TypeError):
        return False, "Angle must be a valid number"

def validate_text_parameters(text, x, y, font_size):
    """Validate text overlay parameters"""
    try:
        if not text or len(text.strip()) == 0:
            return False, "Text cannot be empty"
        
        if len(text) > 500:
            return False, "Text too long (max 500 characters)"
        
        x, y = int(x), int(y)
        if x < 0 or y < 0:
            return False, "Text position must be positive"
        
        font_size = int(font_size)
        if font_size < 8 or font_size > 200:
            return False, "Font size must be between 8 and 200"
        
        return True, "Valid text parameters"
        
    except (ValueError, TypeError):
        return False, "Invalid text parameters"

def validate_filter_type(filter_type):
    """Validate filter type"""
    allowed_filters = [
        'grayscale', 'sepia', 'blur', 'sharpen', 'edge_enhance',
        'emboss', 'find_edges', 'smooth', 'detail', 'gaussian_blur'
    ]
    
    if filter_type.lower() not in allowed_filters:
        return False, f"Invalid filter type. Allowed: {', '.join(allowed_filters)}"
    
    return True, "Valid filter type"
