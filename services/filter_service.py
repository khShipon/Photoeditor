from PIL import Image, ImageFilter, ImageOps
import os

def apply_filter(input_path, filter_type, image_id):
    """Apply various filters to the image"""
    try:
        with Image.open(input_path) as img:
            filtered_img = img.copy()
            
            if filter_type.lower() == 'grayscale':
                filtered_img = ImageOps.grayscale(filtered_img)
                # Convert back to RGB to maintain consistency
                filtered_img = filtered_img.convert('RGB')
                
            elif filter_type.lower() == 'sepia':
                filtered_img = apply_sepia_filter(filtered_img)
                
            elif filter_type.lower() == 'blur':
                filtered_img = filtered_img.filter(ImageFilter.BLUR)
                
            elif filter_type.lower() == 'sharpen':
                filtered_img = filtered_img.filter(ImageFilter.SHARPEN)
                
            elif filter_type.lower() == 'edge_enhance':
                filtered_img = filtered_img.filter(ImageFilter.EDGE_ENHANCE)
                
            elif filter_type.lower() == 'emboss':
                filtered_img = filtered_img.filter(ImageFilter.EMBOSS)
                
            elif filter_type.lower() == 'find_edges':
                filtered_img = filtered_img.filter(ImageFilter.FIND_EDGES)
                
            elif filter_type.lower() == 'smooth':
                filtered_img = filtered_img.filter(ImageFilter.SMOOTH)
                
            elif filter_type.lower() == 'detail':
                filtered_img = filtered_img.filter(ImageFilter.DETAIL)
                
            elif filter_type.lower() == 'gaussian_blur':
                filtered_img = filtered_img.filter(ImageFilter.GaussianBlur(radius=2))
                
            else:
                raise ValueError(f"Unknown filter type: {filter_type}")
            
            # Save filtered image
            output_path = os.path.join('processed', f"{image_id}_filtered_{filter_type}.png")
            filtered_img.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Filter application failed: {str(e)}")

def apply_sepia_filter(img):
    """Apply sepia tone filter to image"""
    try:
        # Convert to RGB if necessary
        if img.mode != 'RGB':
            img = img.convert('RGB')
        
        # Apply sepia transformation
        pixels = img.load()
        width, height = img.size
        
        for py in range(height):
            for px in range(width):
                r, g, b = img.getpixel((px, py))
                
                # Sepia transformation matrix
                tr = int(0.393 * r + 0.769 * g + 0.189 * b)
                tg = int(0.349 * r + 0.686 * g + 0.168 * b)
                tb = int(0.272 * r + 0.534 * g + 0.131 * b)
                
                # Clamp values to 0-255 range
                tr = min(255, tr)
                tg = min(255, tg)
                tb = min(255, tb)
                
                pixels[px, py] = (tr, tg, tb)
        
        return img
        
    except Exception as e:
        raise Exception(f"Sepia filter failed: {str(e)}")

def apply_vintage_filter(input_path, image_id):
    """Apply vintage/retro filter effect"""
    try:
        with Image.open(input_path) as img:
            # Apply sepia first
            vintage = apply_sepia_filter(img.copy())
            
            # Reduce saturation
            from PIL import ImageEnhance
            enhancer = ImageEnhance.Color(vintage)
            vintage = enhancer.enhance(0.7)
            
            # Reduce contrast slightly
            enhancer = ImageEnhance.Contrast(vintage)
            vintage = enhancer.enhance(0.8)
            
            # Add slight blur for softness
            vintage = vintage.filter(ImageFilter.GaussianBlur(radius=0.5))
            
            # Save vintage image
            output_path = os.path.join('processed', f"{image_id}_vintage.png")
            vintage.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Vintage filter failed: {str(e)}")

def apply_custom_filter(input_path, filter_params, image_id):
    """Apply custom filter with user-defined parameters"""
    try:
        with Image.open(input_path) as img:
            filtered = img.copy()
            
            # Apply custom enhancements based on parameters
            from PIL import ImageEnhance
            
            if 'brightness' in filter_params:
                enhancer = ImageEnhance.Brightness(filtered)
                filtered = enhancer.enhance(filter_params['brightness'])
            
            if 'contrast' in filter_params:
                enhancer = ImageEnhance.Contrast(filtered)
                filtered = enhancer.enhance(filter_params['contrast'])
            
            if 'saturation' in filter_params:
                enhancer = ImageEnhance.Color(filtered)
                filtered = enhancer.enhance(filter_params['saturation'])
            
            if 'blur' in filter_params:
                filtered = filtered.filter(ImageFilter.GaussianBlur(radius=filter_params['blur']))
            
            # Save custom filtered image
            output_path = os.path.join('processed', f"{image_id}_custom.png")
            filtered.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Custom filter failed: {str(e)}")
