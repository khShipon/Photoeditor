from flask import Blueprint, request, jsonify
from werkzeug.utils import secure_filename
import os
import uuid
from utils.validators import validate_image_file
from utils.rate_limiter import limiter

upload_bp = Blueprint('upload', __name__)

UPLOAD_FOLDER = 'uploads'
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB

@upload_bp.route('/upload', methods=['POST'])
@limiter.limit("10 per minute")
def upload_image():
    """Upload an image file and return its ID"""
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        # Validate file
        if not validate_image_file(file):
            return jsonify({'error': 'Invalid file format. Only PNG, JPG, JPEG allowed'}), 400
        
        # Check file size
        file.seek(0, os.SEEK_END)
        file_size = file.tell()
        file.seek(0)
        
        if file_size > MAX_FILE_SIZE:
            return jsonify({'error': 'File too large. Maximum size is 10MB'}), 400
        
        # Generate unique filename
        if file.filename:
            file_extension = os.path.splitext(secure_filename(file.filename))[1]
        else:
            file_extension = '.png'  # Default extension
        unique_id = str(uuid.uuid4())
        filename = f"{unique_id}{file_extension}"
        
        # Save file
        file_path = os.path.join(UPLOAD_FOLDER, filename)
        file.save(file_path)
        
        return jsonify({
            'success': True,
            'image_id': unique_id,
            'filename': filename,
            'file_path': file_path,
            'file_size': file_size
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Upload failed: {str(e)}'}), 500
