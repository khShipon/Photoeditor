from flask import Blueprint, request, jsonify, session
from utils.rate_limiter import limiter
import json
import os

session_bp = Blueprint('session', __name__)

@session_bp.route('/save-session', methods=['POST'])
@limiter.limit("5 per minute")
def save_session():
    """Save user session with image states"""
    try:
        data = request.get_json()
        
        if not data or 'session_data' not in data:
            return jsonify({'error': 'Session data required'}), 400
        
        session_data = data['session_data']
        session_id = session.get('session_id')
        
        if not session_id:
            import uuid
            session_id = str(uuid.uuid4())
            session['session_id'] = session_id
        
        # Save session to file (in production, use Redis or database)
        session_file = os.path.join('processed', f"session_{session_id}.json")
        
        with open(session_file, 'w') as f:
            json.dump(session_data, f)
        
        return jsonify({
            'success': True,
            'session_id': session_id
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Session save failed: {str(e)}'}), 500

@session_bp.route('/load-session', methods=['GET'])
@limiter.limit("10 per minute")
def load_session():
    """Load user session data"""
    try:
        session_id = session.get('session_id')
        
        if not session_id:
            return jsonify({'error': 'No active session'}), 404
        
        session_file = os.path.join('processed', f"session_{session_id}.json")
        
        if not os.path.exists(session_file):
            return jsonify({'error': 'Session not found'}), 404
        
        with open(session_file, 'r') as f:
            session_data = json.load(f)
        
        return jsonify({
            'success': True,
            'session_data': session_data,
            'session_id': session_id
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Session load failed: {str(e)}'}), 500

@session_bp.route('/preview', methods=['GET'])
@limiter.limit("10 per minute")
def preview_session():
    """Preview user session data"""
    try:
        session_id = session.get('session_id')
        
        if not session_id:
            return jsonify({'error': 'No active session'}), 404
        
        session_file = os.path.join('processed', f"session_{session_id}.json")
        
        if not os.path.exists(session_file):
            return jsonify({'error': 'Session not found'}), 404
        
        # Generate a preview of the latest processed image
        latest_file = 'path_to_latest_image'  # replace with actual path
        preview_base64 = generate_preview(latest_file, max_size=800)
        
        # Get image dimensions
        with Image.open(latest_file) as img:
            width, height = img.size

        return jsonify({
            'success': True,
            'preview': f"data:image/png;base64,{preview_base64}",
            'width': width,
            'height': height
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Session preview failed: {str(e)}'}), 500
