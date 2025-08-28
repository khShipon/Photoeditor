from PIL import Image, ImageEnhance
import os

def enhance_image(input_path, brightness, contrast, sharpness, saturation, image_id):
    """Enhance image with brightness, contrast, sharpness, and saturation adjustments"""
    try:
        with Image.open(input_path) as img:
            enhanced = img.copy()
            
            # Apply brightness enhancement
            if brightness != 1.0:
                enhancer = ImageEnhance.Brightness(enhanced)
                enhanced = enhancer.enhance(brightness)
            
            # Apply contrast enhancement
            if contrast != 1.0:
                enhancer = ImageEnhance.Contrast(enhanced)
                enhanced = enhancer.enhance(contrast)
            
            # Apply sharpness enhancement
            if sharpness != 1.0:
                enhancer = ImageEnhance.Sharpness(enhanced)
                enhanced = enhancer.enhance(sharpness)
            
            # Apply color/saturation enhancement
            if saturation != 1.0:
                enhancer = ImageEnhance.Color(enhanced)
                enhanced = enhancer.enhance(saturation)
            
            # Save enhanced image
            output_path = os.path.join('processed', f"{image_id}_enhanced.png")
            enhanced.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Image enhancement failed: {str(e)}")

def auto_enhance_image(input_path, image_id):
    """Automatically enhance image with optimal settings"""
    try:
        # Import face enhancement service
        from services.face_enhancement_service import FaceEnhancer
        
        # Create face enhancer instance
        face_enhancer = FaceEnhancer()
        
        # Use face-aware enhancement
        output_path = os.path.join('processed', f"{image_id}_auto_enhanced.png")
        return face_enhancer.enhance_faces(input_path, output_path, image_id)
            
    except Exception as e:
        # Fallback to basic enhancement if face enhancement fails
        try:
            with Image.open(input_path) as img:
                # Auto-enhance using ImageOps
                from PIL import ImageOps
                
                # Auto contrast
                enhanced = ImageOps.autocontrast(img)
                
                # Auto equalize (histogram equalization)
                # enhanced = ImageOps.equalize(enhanced)
                
                # Save enhanced image
                output_path = os.path.join('processed', f"{image_id}_auto_enhanced.png")
                enhanced.save(output_path, 'PNG')
                
                return output_path
                
        except Exception as fallback_error:
            raise Exception(f"Auto enhancement failed: {str(e)}. Fallback also failed: {str(fallback_error)}")

def adjust_levels(input_path, shadows, midtones, highlights, image_id):
    """Adjust shadow, midtone, and highlight levels"""
    try:
        import numpy as np
        
        with Image.open(input_path) as img:
            # Convert to numpy array
            img_array = np.array(img)
            
            # Normalize to 0-1 range
            img_normalized = img_array.astype(np.float32) / 255.0
            
            # Apply level adjustments
            # This is a simplified implementation
            adjusted = np.power(img_normalized, 1.0 / midtones)
            adjusted = np.clip(adjusted, 0, 1)
            
            # Convert back to PIL Image
            adjusted_img = Image.fromarray((adjusted * 255).astype(np.uint8))
            
            # Save adjusted image
            output_path = os.path.join('processed', f"{image_id}_levels.png")
            adjusted_img.save(output_path, 'PNG')
            
            return output_path
            
    except Exception as e:
        raise Exception(f"Level adjustment failed: {str(e)}")
