import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
import os

class FaceDetector:
    """Face detection using OpenCV"""
    
    def __init__(self):
        # Load pre-trained Haar cascade classifier for face detection
        self.face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
        # Load eye cascade for better face detection
        self.eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_eye.xml')
        
    def detect_faces(self, image_path):
        """
        Detect faces in the image and return their coordinates
        Returns list of face coordinates (x, y, w, h)
        """
        try:
            # Read image with OpenCV
            img = cv2.imread(image_path)
            if img is None:
                return []
            
            # Convert to grayscale for face detection
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            
            # Detect faces
            faces = self.face_cascade.detectMultiScale(
                gray,
                scaleFactor=1.1,
                minNeighbors=5,
                minSize=(30, 30),
                flags=cv2.CASCADE_SCALE_IMAGE
            )
            
            # Filter faces using eye detection for better accuracy
            valid_faces = []
            for (x, y, w, h) in faces:
                # Extract face region
                face_roi = gray[y:y+h, x:x+w]
                
                # Detect eyes in the face region
                eyes = self.eye_cascade.detectMultiScale(face_roi, scaleFactor=1.1, minNeighbors=5, minSize=(15, 15))
                
                # Consider it a valid face if at least one eye is detected
                if len(eyes) >= 1:
                    valid_faces.append((x, y, w, h))
            
            return valid_faces
            
        except Exception as e:
            print(f"Face detection error: {str(e)}")
            return []

class FaceEnhancer:
    """Face-specific enhancement service"""
    
    def __init__(self):
        self.face_detector = FaceDetector()
    
    def create_face_mask(self, image_path, faces, padding=0.1):
        """
        Create a mask for detected faces with padding
        Returns PIL Image mask
        """
        try:
            with Image.open(image_path) as img:
                width, height = img.size
                mask = Image.new('L', (width, height), 0)  # Black background
                
                # Draw white rectangles for each face with padding
                for (x, y, w, h) in faces:
                    # Add padding
                    pad_w = int(w * padding)
                    pad_h = int(h * padding)
                    
                    x1 = max(0, x - pad_w)
                    y1 = max(0, y - pad_h)
                    x2 = min(width, x + w + pad_w)
                    y2 = min(height, y + h + pad_h)
                    
                    # Draw filled rectangle on mask
                    from PIL import ImageDraw
                    draw = ImageDraw.Draw(mask)
                    draw.rectangle([x1, y1, x2, y2], fill=255)
                
                # Apply slight blur to mask edges for smoother transitions
                mask = mask.filter(ImageFilter.GaussianBlur(radius=2))
                return mask
                
        except Exception as e:
            print(f"Mask creation error: {str(e)}")
            return None
    
    def enhance_faces(self, input_path, output_path, image_id):
        """
        Enhance faces in the image with selective sharpening and brightness
        """
        try:
            # Detect faces
            faces = self.face_detector.detect_faces(input_path)
            
            if not faces:
                print("No faces detected, applying general enhancement")
                # Fallback to general enhancement if no faces found
                return self._general_enhance(input_path, output_path, image_id)
            
            with Image.open(input_path) as img:
                # Convert to RGB if needed
                if img.mode != 'RGB':
                    img = img.convert('RGB')
                
                # Create face mask
                face_mask = self.create_face_mask(input_path, faces)
                
                # Create enhanced version
                enhanced = img.copy()
                
                # Apply face-specific enhancements
                if face_mask:
                    # Create separate enhancement layers
                    face_enhanced = img.copy()
                    
                    # Enhance brightness for faces (moderate increase)
                    brightness_enhancer = ImageEnhance.Brightness(face_enhanced)
                    face_enhanced = brightness_enhancer.enhance(1.15)
                    
                    # Enhance contrast for faces
                    contrast_enhancer = ImageEnhance.Contrast(face_enhanced)
                    face_enhanced = contrast_enhancer.enhance(1.2)
                    
                    # Sharpen faces significantly
                    sharpness_enhancer = ImageEnhance.Sharpness(face_enhanced)
                    face_enhanced = sharpness_enhancer.enhance(1.4)
                    
                    # Apply face mask to blend enhancements
                    enhanced = self._apply_masked_enhancement(img, face_enhanced, face_mask)
                else:
                    # Apply general enhancements if mask creation failed
                    enhanced = self._general_enhance(img, moderate=True)
                
                # Apply subtle background enhancement
                enhanced = self._enhance_background(enhanced)
                
                # Save result
                enhanced.save(output_path, 'PNG')
                return output_path
                
        except Exception as e:
            print(f"Face enhancement error: {str(e)}")
            # Fallback to general enhancement
            return self._general_enhance(input_path, output_path, image_id)
    
    def _apply_masked_enhancement(self, original, enhanced, mask):
        """Apply enhancement using mask for smooth transitions"""
        try:
            # Convert mask to proper format
            if mask.mode != 'L':
                mask = mask.convert('L')
            
            # Create a copy of the original image
            result = original.copy()
            
            # Convert to RGBA for proper compositing
            if result.mode != 'RGBA':
                result = result.convert('RGBA')
            
            # Create enhanced version with alpha
            enhanced_rgba = enhanced.convert('RGBA')
            
            # Apply mask to alpha channel of enhanced image
            enhanced_array = np.array(enhanced_rgba)
            mask_array = np.array(mask)
            
            # Normalize mask to 0-1 range
            mask_array = mask_array.astype(np.float32) / 255.0
            
            # Create alpha channel based on mask
            alpha_channel = np.zeros((mask_array.shape[0], mask_array.shape[1], 1))
            alpha_channel[:, :, 0] = mask_array
            
            # Blend original and enhanced images
            for c in range(3):  # RGB channels
                enhanced_array[:, :, c] = (
                    original.convert('RGBA').array[:, :, c] * (1 - mask_array) +
                    enhanced_array[:, :, c] * mask_array
                )
            
            # Apply alpha channel
            enhanced_array[:, :, 3] = (mask_array * 255).astype(np.uint8)
            
            # Convert back to PIL Image
            result = Image.fromarray(enhanced_array)
            
            return result
            
        except Exception as e:
            print(f"Masked enhancement error: {str(e)}")
            return enhanced
    
    def _general_enhance(self, input_path, output_path, image_id, moderate=False):
        """Apply general enhancement as fallback"""
        try:
            with Image.open(input_path) as img:
                enhanced = img.copy()
                
                if moderate:
                    # Moderate enhancement to prevent over-brightening
                    brightness_enhancer = ImageEnhance.Brightness(enhanced)
                    enhanced = brightness_enhancer.enhance(1.05)
                    
                    contrast_enhancer = ImageEnhance.Contrast(enhanced)
                    enhanced = contrast_enhancer.enhance(1.1)
                    
                    sharpness_enhancer = ImageEnhance.Sharpness(enhanced)
                    enhanced = sharpness_enhancer.enhance(1.1)
                else:
                    # Standard enhancement
                    brightness_enhancer = ImageEnhance.Brightness(enhanced)
                    enhanced = brightness_enhancer.enhance(1.1)
                    
                    contrast_enhancer = ImageEnhance.Contrast(enhanced)
                    enhanced = contrast_enhancer.enhance(1.2)
                    
                    sharpness_enhancer = ImageEnhance.Sharpness(enhanced)
                    enhanced = sharpness_enhancer.enhance(1.1)
                
                # Save result
                enhanced.save(output_path, 'PNG')
                return output_path
                
        except Exception as e:
            print(f"General enhancement error: {str(e)}")
            raise Exception(f"Enhancement failed: {str(e)}")
    
    def _general_enhance(self, img, moderate=False):
        """Apply general enhancement to PIL Image"""
        enhanced = img.copy()
        
        if moderate:
            # Moderate enhancement to prevent over-brightening
            brightness_enhancer = ImageEnhance.Brightness(enhanced)
            enhanced = brightness_enhancer.enhance(1.05)
            
            contrast_enhancer = ImageEnhance.Contrast(enhanced)
            enhanced = contrast_enhancer.enhance(1.1)
            
            sharpness_enhancer = ImageEnhance.Sharpness(enhanced)
            enhanced = sharpness_enhancer.enhance(1.1)
        else:
            # Standard enhancement
            brightness_enhancer = ImageEnhance.Brightness(enhanced)
            enhanced = brightness_enhancer.enhance(1.1)
            
            contrast_enhancer = ImageEnhance.Contrast(enhanced)
            enhanced = contrast_enhancer.enhance(1.2)
            
            sharpness_enhancer = ImageEnhance.Sharpness(enhanced)
            enhanced = sharpness_enhancer.enhance(1.1)
        
        return enhanced
    
    def _enhance_background(self, img):
        """Apply subtle background enhancement"""
        try:
            # Create a subtle overall enhancement for the background
            # This helps maintain overall image quality while focusing on faces
            
            # Apply very slight brightness and contrast
            brightness_enhancer = ImageEnhance.Brightness(img)
            img = brightness_enhancer.enhance(1.02)
            
            contrast_enhancer = ImageEnhance.Contrast(img)
            img = contrast_enhancer.enhance(1.05)
            
            # Apply slight unsharp mask for overall clarity
            img = img.filter(ImageFilter.UnsharpMask(radius=2, percent=150, threshold=3))
            
            return img
            
        except Exception as e:
            print(f"Background enhancement error: {str(e)}")
            return img
    
    def analyze_image_brightness(self, image_path):
        """Analyze image brightness to prevent over-brightening"""
        try:
            with Image.open(image_path) as img:
                # Convert to grayscale for brightness analysis
                if img.mode != 'L':
                    img = img.convert('L')
                
                # Convert to numpy array
                img_array = np.array(img)
                
                # Calculate average brightness (0-255)
                avg_brightness = np.mean(img_array)
                
                # Calculate histogram
                hist, bins = np.histogram(img_array.flatten(), 256, [0, 256])
                
                # Determine if image is too bright or too dark
                if avg_brightness > 200:
                    return "too_bright"
                elif avg_brightness < 55:
                    return "too_dark"
                else:
                    return "normal"
                    
        except Exception as e:
            print(f"Brightness analysis error: {str(e)}")
            return "normal"
    
    def get_adaptive_enhancement_params(self, image_path):
        """Get adaptive enhancement parameters based on image analysis"""
        brightness_level = self.analyze_image_brightness(image_path)
        
        params = {
            "brightness": 1.0,
            "contrast": 1.0,
            "sharpness": 1.0,
            "saturation": 1.0
        }
        
        if brightness_level == "too_bright":
            # Reduce brightness, increase contrast
            params["brightness"] = 0.95
            params["contrast"] = 1.15
            params["sharpness"] = 1.1
        elif brightness_level == "too_dark":
            # Increase brightness and contrast
            params["brightness"] = 1.15
            params["contrast"] = 1.2
            params["sharpness"] = 1.2
        else:
            # Normal enhancement
            params["brightness"] = 1.05
            params["contrast"] = 1.1
            params["sharpness"] = 1.1
        
        return params
