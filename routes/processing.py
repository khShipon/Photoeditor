from flask import Blueprint, request, jsonify, send_file
from services.image_service import crop_image, resize_image, transform_image, resize_image_with_units, upscale_image_quality
from services.enhancement_service import enhance_image
from services.filter_service import apply_filter
from services.text_service import add_text_overlay
from services.layer_service import apply_layer_positioning
from utils.rate_limiter import limiter
import os
import io

processing_bp = Blueprint('processing', __name__)

@processing_bp.route('/crop', methods=['POST'])
@limiter.limit("10 per minute")
def crop():
    """Crop image with specified coordinates"""
    try:
        data = request.get_json()
        
        required_fields = ['image_id', 'x', 'y', 'width', 'height']
        if not data or not all(field in data for field in required_fields):
            return jsonify({'error': 'Image ID and crop coordinates (x, y, width, height) required'}), 400
        
        image_id = data['image_id']
        x, y, width, height = data['x'], data['y'], data['width'], data['height']
        
        # Find the image file
        input_path = None
        for ext in ['.png', '.jpg', '.jpeg']:
            test_path = os.path.join('uploads', f"{image_id}{ext}")
            if os.path.exists(test_path):
                input_path = test_path
                break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Crop image
        cropped_image = crop_image(input_path, x, y, width, height, image_id)
        
        # Save cropped image to a byte stream
        img_io = io.BytesIO()
        cropped_image.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Cropping failed: {str(e)}'}), 500

@processing_bp.route('/resize', methods=['POST'])
@limiter.limit("10 per minute")
def resize():
    """Resize image with new dimensions"""
    try:
        data = request.get_json()
        
        if not data or 'image_id' not in data:
            return jsonify({'error': 'Image ID required'}), 400
        
        image_id = data['image_id']
        width = data.get('width')
        height = data.get('height')
        unit = data.get('unit', 'pixels')
        
        if not width and not height:
            return jsonify({'error': 'At least width or height required'}), 400
        
        # Find the most recent image file (processed or original)
        input_path = None
        import glob
        processed_files = glob.glob(os.path.join('processed', f"{image_id}_*"))
        if processed_files:
            processed_files.sort(key=os.path.getmtime, reverse=True)
            input_path = processed_files[0]
        
        if not input_path:
            for ext in ['.png', '.jpg', '.jpeg']:
                test_path = os.path.join('uploads', f"{image_id}{ext}")
                if os.path.exists(test_path):
                    input_path = test_path
                    break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Resize image with units
        resized_image = resize_image_with_units(input_path, width, height, unit, image_id)
        
        # Save resized image to a byte stream
        img_io = io.BytesIO()
        resized_image.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Resizing failed: {str(e)}'}), 500

@processing_bp.route('/enhance', methods=['POST'])
@limiter.limit("10 per minute")
def enhance():
    """Enhance image with brightness, contrast, sharpness, saturation"""
    try:
        data = request.get_json()
        
        if not data or 'image_id' not in data:
            return jsonify({'error': 'Image ID required'}), 400
        
        image_id = data['image_id']
        brightness = data.get('brightness', 1.0)
        contrast = data.get('contrast', 1.0)
        sharpness = data.get('sharpness', 1.0)
        saturation = data.get('saturation', 1.0)
        
        # Find the image file
        input_path = None
        for ext in ['.png', '.jpg', '.jpeg']:
            test_path = os.path.join('uploads', f"{image_id}{ext}")
            if os.path.exists(test_path):
                input_path = test_path
                break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Enhance image
        enhanced_image = enhance_image(input_path, brightness, contrast, sharpness, saturation, image_id)
        
        # Save enhanced image to a byte stream
        img_io = io.BytesIO()
        enhanced_image.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Enhancement failed: {str(e)}'}), 500

@processing_bp.route('/auto-enhance', methods=['POST'])
@limiter.limit("10 per minute")
def auto_enhance():
    """Automatically enhance image with optimal settings"""
    try:
        data = request.get_json()
        
        if not data or 'image_id' not in data:
            return jsonify({'error': 'Image ID required'}), 400
        
        image_id = data['image_id']
        
        # Find the most recent image file (processed or original)
        input_path = None
        import glob
        processed_files = glob.glob(os.path.join('processed', f"{image_id}_*"))
        if processed_files:
            processed_files.sort(key=os.path.getmtime, reverse=True)
            input_path = processed_files[0]
        
        if not input_path:
            for ext in ['.png', '.jpg', '.jpeg']:
                test_path = os.path.join('uploads', f"{image_id}{ext}")
                if os.path.exists(test_path):
                    input_path = test_path
                    break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Auto enhance image
        from services.enhancement_service import auto_enhance_image
        enhanced_image = auto_enhance_image(input_path, image_id)
        
        # Save enhanced image to a byte stream
        img_io = io.BytesIO()
        enhanced_image.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Auto enhancement failed: {str(e)}'}), 500

@processing_bp.route('/upscale', methods=['POST'])
@limiter.limit("5 per minute")
def upscale():
    """Upscale image quality for professional printing"""
    try:
        data = request.get_json()
        
        if not data or 'image_id' not in data:
            return jsonify({'error': 'Image ID required'}), 400
        
        image_id = data['image_id']
        
        # Find the most recent image file (processed or original)
        input_path = None
        import glob
        processed_files = glob.glob(os.path.join('processed', f"{image_id}_*"))
        if processed_files:
            processed_files.sort(key=os.path.getmtime, reverse=True)
            input_path = processed_files[0]
        
        if not input_path:
            for ext in ['.png', '.jpg', '.jpeg']:
                test_path = os.path.join('uploads', f"{image_id}{ext}")
                if os.path.exists(test_path):
                    input_path = test_path
                    break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Upscale image
        upscaled_image = upscale_image_quality(input_path, image_id)
        
        # Save upscaled image to a byte stream
        img_io = io.BytesIO()
        upscaled_image.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Upscaling failed: {str(e)}'}), 500

@processing_bp.route('/transform', methods=['POST'])
@limiter.limit("10 per minute")
def transform():
    """Transform image with flip and rotate operations"""
    try:
        data = request.get_json()
        
        if not data or 'image_id' not in data:
            return jsonify({'error': 'Image ID required'}), 400
        
        image_id = data['image_id']
        flip_horizontal = data.get('flip_horizontal', False)
        flip_vertical = data.get('flip_vertical', False)
        rotate_angle = data.get('rotate_angle', 0)
        
        # Find the image file
        input_path = None
        for ext in ['.png', '.jpg', '.jpeg']:
            test_path = os.path.join('uploads', f"{image_id}{ext}")
            if os.path.exists(test_path):
                input_path = test_path
                break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Transform image
        transformed_image = transform_image(input_path, flip_horizontal, flip_vertical, rotate_angle, image_id)
        
        # Save transformed image to a byte stream
        img_io = io.BytesIO()
        transformed_image.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Transformation failed: {str(e)}'}), 500

@processing_bp.route('/filter', methods=['POST'])
@limiter.limit("10 per minute")
def filter_image():
    """Apply filters to image"""
    try:
        data = request.get_json()
        
        if not data or 'image_id' not in data or 'filter_type' not in data:
            return jsonify({'error': 'Image ID and filter type required'}), 400
        
        image_id = data['image_id']
        filter_type = data['filter_type']
        
        # Find the image file
        input_path = None
        for ext in ['.png', '.jpg', '.jpeg']:
            test_path = os.path.join('uploads', f"{image_id}{ext}")
            if os.path.exists(test_path):
                input_path = test_path
                break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Apply filter
        filtered_image = apply_filter(input_path, filter_type, image_id)
        
        # Save filtered image to a byte stream
        img_io = io.BytesIO()
        filtered_image.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Filter application failed: {str(e)}'}), 500

@processing_bp.route('/add-text', methods=['POST'])
@limiter.limit("10 per minute")
def add_text():
    """Add text overlay to image"""
    try:
        data = request.get_json()
        
        required_fields = ['image_id', 'text', 'x', 'y']
        if not data or not all(field in data for field in required_fields):
            return jsonify({'error': 'Image ID, text, and position (x, y) required'}), 400
        
        image_id = data['image_id']
        text = data['text']
        x, y = data['x'], data['y']
        font_size = data.get('font_size', 20)
        color = data.get('color', '#000000')
        font_style = data.get('font_style', 'arial')
        
        # Find the image file
        input_path = None
        for ext in ['.png', '.jpg', '.jpeg']:
            test_path = os.path.join('uploads', f"{image_id}{ext}")
            if os.path.exists(test_path):
                input_path = test_path
                break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Add text overlay
        image_with_text = add_text_overlay(input_path, text, x, y, font_size, color, font_style, image_id)
        
        # Save image with text to a byte stream
        img_io = io.BytesIO()
        image_with_text.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Text overlay failed: {str(e)}'}), 500

@processing_bp.route('/apply-layers', methods=['POST'])
@limiter.limit("10 per minute")
def apply_layers():
    """Apply layer positioning to image (e.g., text overlays at specific positions)"""
    try:
        data = request.get_json()
        
        required_fields = ['image_id', 'layers']
        if not data or not all(field in data for field in required_fields):
            return jsonify({'error': 'Image ID and layers data required'}), 400
        
        image_id = data['image_id']
        layers = data['layers']
        
        # Find the image file (check processed folder first for latest version)
        input_path = None
        
        # First, try to find the most recent processed file
        import glob
        processed_files = glob.glob(os.path.join('processed', f"{image_id}_*"))
        if processed_files:
            # Sort by modification time, newest first
            processed_files.sort(key=os.path.getmtime, reverse=True)
            input_path = processed_files[0]
        
        # If no processed files, look for original upload
        if not input_path:
            for ext in ['.png', '.jpg', '.jpeg']:
                test_path = os.path.join('uploads', f"{image_id}{ext}")
                if os.path.exists(test_path):
                    input_path = test_path
                    break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Apply layer positioning
        layered_image = apply_layer_positioning(input_path, layers, image_id)
        
        # Save layered image to a byte stream
        img_io = io.BytesIO()
        layered_image.save(img_io, 'PNG')
        img_io.seek(0)
        
        return send_file(img_io, mimetype='image/png')
        
    except Exception as e:
        return jsonify({'error': f'Layer positioning failed: {str(e)}'}), 500
