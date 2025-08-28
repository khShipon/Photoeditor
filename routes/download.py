from flask import Blueprint, request, jsonify, send_file
from services.image_service import convert_image_format, generate_preview
from utils.rate_limiter import limiter
import os
import base64

download_bp = Blueprint('download', __name__)

@download_bp.route('/download', methods=['GET'])
@limiter.limit("20 per minute")
def download_image():
    """Download image with specified format and compression"""
    try:
        image_id = request.args.get('image_id')
        format_type = request.args.get('format', 'PNG').upper()
        quality = int(request.args.get('quality', 95))
        
        if not image_id:
            return jsonify({'error': 'Image ID required'}), 400
        
        if format_type not in ['PNG', 'JPG', 'JPEG']:
            return jsonify({'error': 'Invalid format. Use PNG, JPG, or JPEG'}), 400
        
        # Find the most recent processed file or original upload
        input_path = None
        
        # First, try to find the most recent processed file
        import glob
        processed_files = glob.glob(os.path.join('processed', f"{image_id}_*"))
        if processed_files:
            # Sort by modification time, newest first
            processed_files.sort(key=os.path.getmtime, reverse=True)
            input_path = processed_files[0]
            print(f"Download using processed file: {input_path}")
        
        # If no processed files, look for original upload
        if not input_path:
            for ext in ['.png', '.jpg', '.jpeg']:
                test_path = os.path.join('uploads', f"{image_id}{ext}")
                if os.path.exists(test_path):
                    input_path = test_path
                    print(f"Download using original file: {input_path}")
                    break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Convert format if needed
        if format_type in ['JPG', 'JPEG']:
            output_path = convert_image_format(input_path, 'JPEG', quality, image_id)
        else:
            output_path = convert_image_format(input_path, 'PNG', quality, image_id)
        
        # Return file for download
        return send_file(
            output_path,
            as_attachment=True,
            download_name=f"{image_id}.{format_type.lower()}"
        )
        
    except Exception as e:
        return jsonify({'error': f'Download failed: {str(e)}'}), 500

@download_bp.route('/preview', methods=['GET'])
@limiter.limit("30 per minute")
def preview_image():
    """Generate base64 preview of image"""
    try:
        image_id = request.args.get('image_id')
        max_size = int(request.args.get('max_size', 300))
        
        if not image_id:
            return jsonify({'error': 'Image ID required'}), 400
        
        # Find the image file (check processed folder first for latest version)
        input_path = None
        
        # First, try to find the most recent processed file
        import glob
        processed_files = glob.glob(os.path.join('processed', f"{image_id}_*"))
        if processed_files:
            # Sort by modification time, newest first
            processed_files.sort(key=os.path.getmtime, reverse=True)
            input_path = processed_files[0]
            print(f"Preview using processed file: {input_path}")
        
        # If no processed files, look for original upload
        if not input_path:
            for ext in ['.png', '.jpg', '.jpeg']:
                test_path = os.path.join('uploads', f"{image_id}{ext}")
                if os.path.exists(test_path):
                    input_path = test_path
                    break
        
        if not input_path:
            return jsonify({'error': 'Image not found'}), 404
        
        # Generate preview
        preview_data = generate_preview(input_path, max_size)

        # Get image dimensions
        from PIL import Image
        with Image.open(input_path) as img:
            width, height = img.size
        
        return jsonify({
            'success': True,
            'preview': preview_data,
            'width': width,
            'height': height,
            'image_id': image_id
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Preview generation failed: {str(e)}'}), 500
