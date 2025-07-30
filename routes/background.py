from flask import Blueprint, request, jsonify
from services.ai_service import remove_background
from services.image_service import add_background_color, add_background_image
from utils.rate_limiter import limiter
import os

background_bp = Blueprint('background', __name__)

@background_bp.route('/remove-bg', methods=['POST'])
@limiter.limit("5 per minute")
def remove_bg():
    """Remove background from image using AI"""
    try:
        data = request.get_json()
        
        if not data or 'image_id' not in data:
            return jsonify({'error': 'Image ID required'}), 400
        
        image_id = data['image_id']
        
        # Find the image file
        input_path = None
        for ext in ['.png', '.jpg', '.jpeg']:
            test_path = os.path.join('uploads', f"{image_id}{ext}")
            if os.path.exists(test_path):
                input_path = test_path
                break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Remove background
        output_path = remove_background(input_path, image_id)
        
        return jsonify({
            'success': True,
            'output_path': output_path,
            'image_id': image_id
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Background removal failed: {str(e)}'}), 500

@background_bp.route('/add-bg-color', methods=['POST'])
@limiter.limit("10 per minute")
def add_bg_color():
    """Add solid color background to image"""
    try:
        data = request.get_json()
        
        if not data or 'image_id' not in data or 'color' not in data:
            return jsonify({'error': 'Image ID and color required'}), 400
        
        image_id = data['image_id']
        color = data['color']
        
        # Validate hex color
        if not color.startswith('#') or len(color) != 7:
            return jsonify({'error': 'Invalid hex color format'}), 400
        
        # Find the most recent image file (processed or original)
        input_path = None
        
        # First check for processed files (likely background removed)
        import glob
        processed_files = glob.glob(os.path.join('processed', f"{image_id}_*"))
        if processed_files:
            # Sort by modification time, newest first
            processed_files.sort(key=os.path.getmtime, reverse=True)
            input_path = processed_files[0]
        
        # If no processed files, use original upload
        if not input_path:
            for ext in ['.png', '.jpg', '.jpeg']:
                test_path = os.path.join('uploads', f"{image_id}{ext}")
                if os.path.exists(test_path):
                    input_path = test_path
                    break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Add background color
        output_path = add_background_color(input_path, color, image_id)
        
        return jsonify({
            'success': True,
            'output_path': output_path,
            'image_id': image_id
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Adding background color failed: {str(e)}'}), 500

@background_bp.route('/add-bg-image', methods=['POST'])
@limiter.limit("10 per minute")
def add_bg_image():
    """Add custom background image"""
    try:
        data = request.get_json()
        
        if not data or 'foreground_id' not in data or 'background_id' not in data:
            return jsonify({'error': 'Foreground and background image IDs required'}), 400
        
        foreground_id = data['foreground_id']
        background_id = data['background_id']
        
        # Find the image files
        foreground_path = None
        background_path = None
        
        for ext in ['.png', '.jpg', '.jpeg']:
            fg_test = os.path.join('uploads', f"{foreground_id}{ext}")
            bg_test = os.path.join('uploads', f"{background_id}{ext}")
            
            if os.path.exists(fg_test):
                foreground_path = fg_test
            if os.path.exists(bg_test):
                background_path = bg_test
        
        if not foreground_path or not background_path:
            return jsonify({'error': 'One or both images not found'}), 404
        
        # Add background image
        output_path = add_background_image(foreground_path, background_path, foreground_id)
        
        return jsonify({
            'success': True,
            'output_path': output_path,
            'image_id': foreground_id
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Adding background image failed: {str(e)}'}), 500
