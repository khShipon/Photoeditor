from PIL import Image, ImageOps
import os
import uuid

def crop_image(input_path, x, y, width, height, image_id):
    """Crop image with specified coordinates"""
    try:
        with Image.open(input_path) as img:
            # Validate coordinates
            if x < 0 or y < 0 or x + width > img.width or y + height > img.height:
                raise ValueError("Crop coordinates out of bounds")
            
            cropped = img.crop((x, y, x + width, y + height))
            
            # Save cropped image
            processed_dir = os.path.abspath('processed')
            os.makedirs(processed_dir, exist_ok=True)
            output_path = os.path.join(processed_dir, f"{image_id}_cropped.png")
            cropped.save(output_path, 'PNG')
            
            return output_path
    except Exception as e:
        raise Exception(f"Crop operation failed: {str(e)}")

def resize_image(input_path, width, height, image_id):
    """Resize image maintaining aspect ratio if only one dimension provided"""
    try:
        with Image.open(input_path) as img:
            original_width, original_height = img.size
            
            # Calculate missing dimension to maintain aspect ratio
            if width and not height:
                aspect_ratio = original_height / original_width
                height = int(width * aspect_ratio)
            elif height and not width:
                aspect_ratio = original_width / original_height
                width = int(height * aspect_ratio)
            
            resized = img.resize((width, height), Image.Resampling.LANCZOS)
            
            # Save resized image
            processed_dir = os.path.abspath('processed')
            os.makedirs(processed_dir, exist_ok=True)
            output_path = os.path.join(processed_dir, f"{image_id}_resized.png")
            resized.save(output_path, 'PNG')
            
            return output_path
    except Exception as e:
        raise Exception(f"Resize operation failed: {str(e)}")

def transform_image(input_path, flip_horizontal, flip_vertical, rotate_angle, image_id):
    """Apply flip and rotate transformations"""
    try:
        with Image.open(input_path) as img:
            transformed = img.copy()
            
            # Apply flips
            if flip_horizontal:
                transformed = ImageOps.mirror(transformed)
            if flip_vertical:
                transformed = ImageOps.flip(transformed)
            
            # Apply rotation
            if rotate_angle != 0:
                transformed = transformed.rotate(rotate_angle, expand=True)
            
            # Save transformed image
            processed_dir = os.path.abspath('processed')
            os.makedirs(processed_dir, exist_ok=True)
            output_path = os.path.join(processed_dir, f"{image_id}_transformed.png")
            transformed.save(output_path, 'PNG')
            
            return output_path
    except Exception as e:
        raise Exception(f"Transform operation failed: {str(e)}")

def add_background_color(input_path, hex_color, image_id):
    """Add solid color background to image"""
    try:
        with Image.open(input_path) as img:
            # Convert to RGBA if not already
            if img.mode != 'RGBA':
                img = img.convert('RGBA')
            
            # Create background with specified color
            rgb_color = tuple(int(hex_color[i:i+2], 16) for i in (1, 3, 5))
            background = Image.new('RGB', img.size, rgb_color)
            
            # Composite the image onto the background
            background.paste(img, mask=img.split()[-1])  # Use alpha channel as mask
            
            # Save result
            processed_dir = os.path.abspath('processed')
            os.makedirs(processed_dir, exist_ok=True)
            output_path = os.path.join(processed_dir, f"{image_id}_bg_color.png")
            background.save(output_path, 'PNG')
            
            return output_path
    except Exception as e:
        raise Exception(f"Background color addition failed: {str(e)}")

def add_background_image(foreground_path, background_path, image_id):
    """Add custom background image"""
    try:
        with Image.open(foreground_path) as fg_img, Image.open(background_path) as bg_img:
            # Convert foreground to RGBA if not already
            if fg_img.mode != 'RGBA':
                fg_img = fg_img.convert('RGBA')
            
            # Resize background to match foreground
            bg_img = bg_img.resize(fg_img.size, Image.Resampling.LANCZOS)
            
            # Convert background to RGB
            if bg_img.mode != 'RGB':
                bg_img = bg_img.convert('RGB')
            
            # Composite the foreground onto the background
            bg_img.paste(fg_img, mask=fg_img.split()[-1])  # Use alpha channel as mask
            
            # Save result
            output_path = os.path.join('processed', f"{image_id}_bg_image.png")
            bg_img.save(output_path, 'PNG')
            
            return output_path
    except Exception as e:
        raise Exception(f"Background image addition failed: {str(e)}")

def convert_image_format(input_path, format_type, quality, image_id):
    """Convert image to specified format"""
    try:
        with Image.open(input_path) as img:
            # Convert to RGB for JPEG format
            if format_type == 'JPEG' and img.mode in ('RGBA', 'LA', 'P'):
                # Create white background for transparent images
                background = Image.new('RGB', img.size, (255, 255, 255))
                if img.mode == 'P':
                    img = img.convert('RGBA')
                background.paste(img, mask=img.split()[-1] if img.mode == 'RGBA' else None)
                img = background
            
            # Save with specified format
            extension = 'jpg' if format_type == 'JPEG' else 'png'
            output_path = os.path.join('processed', f"{image_id}_converted.{extension}")
            
            if format_type == 'JPEG':
                img.save(output_path, format_type, quality=quality, optimize=True)
            else:
                img.save(output_path, format_type, optimize=True)
            
            return output_path
    except Exception as e:
        raise Exception(f"Format conversion failed: {str(e)}")

def generate_preview(input_path, max_size):
    """Generate base64 preview of image"""
    try:
        import base64
        import io
        
        with Image.open(input_path) as img:
            # Calculate new size maintaining aspect ratio
            img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            
            # Preserve transparency for PNG files
            if img.mode in ('RGBA', 'LA') or 'transparency' in img.info:
                # Save as PNG to preserve transparency
                buffer = io.BytesIO()
                img.save(buffer, format='PNG')
                img_str = base64.b64encode(buffer.getvalue()).decode()
                return f"data:image/png;base64,{img_str}"
            else:
                # Convert to RGB for JPEG
                if img.mode in ('P', 'L'):
                    img = img.convert('RGB')
                
                # Convert to base64
                buffer = io.BytesIO()
                img.save(buffer, format='JPEG', quality=85)
                img_str = base64.b64encode(buffer.getvalue()).decode()
                return f"data:image/jpeg;base64,{img_str}"
    except Exception as e:
        raise Exception(f"Preview generation failed: {str(e)}")

def resize_image_with_units(input_path, width, height, unit, image_id):
    """Resize image with support for different units"""
    try:
        with Image.open(input_path) as img:
            original_width, original_height = img.size
            
            # Convert to pixels based on unit
            if unit == 'pixels':
                pixel_width = width
                pixel_height = height
            elif unit == 'inches':
                # Assume 300 DPI for conversion
                dpi = 300
                pixel_width = width * dpi if width else None
                pixel_height = height * dpi if height else None
            elif unit == 'cm':
                # Convert CM to inches then to pixels (300 DPI)
                cm_to_inch = 0.393701
                dpi = 300
                pixel_width = width * cm_to_inch * dpi if width else None
                pixel_height = height * cm_to_inch * dpi if height else None
            elif unit == 'percent':
                # Calculate percentage of original dimensions
                pixel_width = (original_width * width / 100) if width else None
                pixel_height = (original_height * height / 100) if height else None
            else:
                raise Exception(f"Unsupported unit: {unit}")
            
            # Calculate missing dimension maintaining aspect ratio
            if pixel_width and not pixel_height:
                aspect_ratio = original_height / original_width
                pixel_height = int(pixel_width * aspect_ratio)
            elif pixel_height and not pixel_width:
                aspect_ratio = original_width / original_height
                pixel_width = int(pixel_height * aspect_ratio)
            
            # Resize image
            resized_img = img.resize((int(pixel_width), int(pixel_height)), Image.Resampling.LANCZOS)
            
            # Save result
            output_path = os.path.join('processed', f"{image_id}_resized.png")
            resized_img.save(output_path, 'PNG')
            
            return output_path
    except Exception as e:
        raise Exception(f"Resize with units failed: {str(e)}")

def auto_enhance_image(input_path, image_id):
    """Automatically enhance image with optimal settings"""
    try:
        from PIL import ImageEnhance
        
        with Image.open(input_path) as img:
            enhanced = img.copy()
            
            # Auto-enhance with optimal settings
            # Brightness: slightly increase
            brightness_enhancer = ImageEnhance.Brightness(enhanced)
            enhanced = brightness_enhancer.enhance(1.1)
            
            # Contrast: increase moderately
            contrast_enhancer = ImageEnhance.Contrast(enhanced)
            enhanced = contrast_enhancer.enhance(1.2)
            
            # Sharpness: enhance slightly
            sharpness_enhancer = ImageEnhance.Sharpness(enhanced)
            enhanced = sharpness_enhancer.enhance(1.1)
            
            # Color/Saturation: enhance slightly
            color_enhancer = ImageEnhance.Color(enhanced)
            enhanced = color_enhancer.enhance(1.1)
            
            # Save result
            output_path = os.path.join('processed', f"{image_id}_auto_enhanced.png")
            enhanced.save(output_path, 'PNG')
            
            return output_path
    except Exception as e:
        raise Exception(f"Auto enhancement failed: {str(e)}")

def upscale_image_quality(input_path, image_id):
    """Upscale image quality for professional printing (targeting ~1MB output)"""
    try:
        with Image.open(input_path) as img:
            # Get original dimensions
            original_width, original_height = img.size
            original_size = os.path.getsize(input_path)
            
            # Calculate target dimensions for ~1MB file
            # Use a multiplier based on current file size
            if original_size < 100000:  # Less than 100KB
                scale_factor = 3.0
            elif original_size < 500000:  # Less than 500KB
                scale_factor = 2.0
            else:
                scale_factor = 1.5
            
            new_width = int(original_width * scale_factor)
            new_height = int(original_height * scale_factor)
            
            # Upscale using LANCZOS for high quality
            upscaled = img.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # Apply additional sharpening for print quality
            from PIL import ImageEnhance, ImageFilter
            
            # Enhance sharpness
            sharpness_enhancer = ImageEnhance.Sharpness(upscaled)
            upscaled = sharpness_enhancer.enhance(1.2)
            
            # Apply unsharp mask for professional quality
            upscaled = upscaled.filter(ImageFilter.UnsharpMask(radius=1, percent=150, threshold=3))
            
            # Enhance contrast slightly for better print quality
            contrast_enhancer = ImageEnhance.Contrast(upscaled)
            upscaled = contrast_enhancer.enhance(1.1)
            
            # Save with high quality settings
            output_path = os.path.join('processed', f"{image_id}_upscaled.png")
            
            # For PNG, use maximum compression without quality loss
            if upscaled.mode in ('RGBA', 'LA') or 'transparency' in upscaled.info:
                upscaled.save(output_path, 'PNG', optimize=True)
            else:
                # For non-transparent images, save as high-quality JPEG if that results in better size
                jpg_path = os.path.join('processed', f"{image_id}_upscaled.jpg")
                upscaled.convert('RGB').save(jpg_path, 'JPEG', quality=95, optimize=True)
                
                # Choose the format that gives better quality/size ratio
                if os.path.exists(jpg_path):
                    jpg_size = os.path.getsize(jpg_path)
                    upscaled.save(output_path, 'PNG', optimize=True)
                    png_size = os.path.getsize(output_path)
                    
                    # Use JPEG if it's smaller and still good quality
                    if jpg_size < png_size and jpg_size > 800000:  # At least 800KB for good quality
                        os.remove(output_path)
                        output_path = jpg_path
                    else:
                        os.remove(jpg_path)
            
            return output_path
    except Exception as e:
        raise Exception(f"Image upscaling failed: {str(e)}")
