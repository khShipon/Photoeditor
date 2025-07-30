import os
import logging
from flask import Flask
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix
from utils.cleanup import start_cleanup_scheduler
from utils.rate_limiter import limiter

# Configure logging
logging.basicConfig(level=logging.DEBUG)

# Create Flask app
app = Flask(__name__)
app.secret_key = os.environ.get("SESSION_SECRET", "dev-secret-key-change-in-production")
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)

# Configure CORS
CORS(app, origins=["*"])

# Initialize rate limiter
limiter.init_app(app)

# Create necessary directories
os.makedirs('uploads', exist_ok=True)
os.makedirs('processed', exist_ok=True)
os.makedirs('static', exist_ok=True)

# Register blueprints
from routes.upload import upload_bp
from routes.background import background_bp
from routes.processing import processing_bp
from routes.download import download_bp
from routes.session import session_bp

app.register_blueprint(upload_bp)
app.register_blueprint(background_bp)
app.register_blueprint(processing_bp)
app.register_blueprint(download_bp)
app.register_blueprint(session_bp)

# Register main route
@app.route('/')
def index():
    from flask import render_template
    return render_template('index.html')

# Start background cleanup scheduler
start_cleanup_scheduler()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
