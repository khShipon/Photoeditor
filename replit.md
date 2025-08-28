# AI Photo Editor

**Type of app:**  
A full-stack AI-powered photo editor web application.  
- **Backend:** Flask REST API (Python) for image upload, processing, enhancement, background removal, filters, text overlay, and more.
- **Frontend:** Responsive web UI (HTML/CSS/JS) served by Flask.

**How to run locally:**
1. Install dependencies (Python 3.11+):
   ```
   pip install -r requirements.txt
   ```
   or
   ```
   pip install -e .
   ```
2. Start the backend server:
   ```
   python main.py
   ```
3. Open your browser and go to:
   ```
   http://localhost:5000
   ```
   The frontend UI will be available there.

---

## Overview

This is a Flask-based REST API backend for an AI-powered photo editor application. The system provides comprehensive image processing capabilities including AI background removal, image enhancements, transformations, filters, and text overlays. It's designed to handle file uploads, process images through various AI and traditional image processing operations, and serve the results back to clients.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Backend Framework
- **Flask**: Chosen as the web framework for its simplicity and flexibility in building REST APIs
- **Blueprint-based modular design**: Separates different functionalities into distinct route modules for better organization and maintainability
- **CORS enabled**: Allows cross-origin requests for frontend integration

### File Storage Strategy
- **Local file system storage**: Uses three main directories:
  - `uploads/`: Temporary storage for original uploaded files
  - `processed/`: Storage for processed/modified images
  - `static/`: Static assets and resources
- **UUID-based file naming**: Prevents filename conflicts and provides unique identifiers for images

### Rate Limiting
- **Flask-Limiter integration**: Implements rate limiting to prevent abuse
- **Memory-based storage**: Uses in-memory storage for rate limit tracking (suitable for development)
- **Custom fallback limiter**: Includes a file-based rate limiter as backup

## Key Components

### 1. Image Upload Module (`routes/upload.py`)
- Handles file validation (format, size, MIME type)
- Generates unique IDs for uploaded images
- Supports PNG, JPG, JPEG formats up to 10MB
- Implements secure filename handling

### 2. AI Background Removal (`routes/background.py`, `services/ai_service.py`)
- Primary: Uses `rembg` library for AI-powered background removal
- Fallback: Basic edge detection algorithm when rembg is unavailable
- Outputs transparent PNG files

### 3. Image Processing Services
- **Core Operations** (`services/image_service.py`): Crop, resize, flip, rotate
- **Enhancement** (`services/enhancement_service.py`): Brightness, contrast, sharpness, saturation
- **Filters** (`services/filter_service.py`): Grayscale, sepia, blur, sharpen, emboss, etc.
- **Text Overlay** (`services/text_service.py`): Add text with customizable fonts, colors, positions

### 4. Session Management (`routes/session.py`)
- File-based session storage for tracking user image states
- UUID-based session identification
- JSON serialization for session data persistence

### 5. Download System (`routes/download.py`)
- Format conversion (PNG, JPG, JPEG)
- Quality/compression settings
- Direct file download responses

### 6. Utility Systems
- **Cleanup Service** (`utils/cleanup.py`): Automated file cleanup based on age and size
- **Validators** (`utils/validators.py`): File validation and coordinate checking
- **File Utilities** (`utils/file_utils.py`): Common file operations

## Data Flow

1. **Upload**: Client uploads image → Validation → Save to `uploads/` → Return image ID
2. **Processing**: Client requests processing with image ID → Locate file → Apply operation → Save to `processed/` → Return result path
3. **Download**: Client requests download → Locate processed file → Apply format conversion if needed → Stream file response
4. **Cleanup**: Background scheduler removes old files to manage storage

## External Dependencies

### Core Libraries
- **Flask**: Web framework and routing
- **Pillow (PIL)**: Primary image processing library
- **rembg**: AI background removal (optional with fallback)
- **Flask-CORS**: Cross-origin resource sharing
- **Flask-Limiter**: Rate limiting functionality

### Optional Dependencies
- **NumPy**: Array operations for advanced image processing
- **ImageOps**: Additional image operations from Pillow

### Frontend Assets
- **Bootstrap**: UI framework (loaded via CDN)
- **Font Awesome**: Icons (loaded via CDN)
- **Custom CSS/JS**: Application-specific styling and functionality

## Deployment Strategy

### Development Setup
- Uses Flask's built-in development server
- Debug mode enabled for development
- Local file storage for simplicity
- Memory-based rate limiting

### Production Considerations
- **File Storage**: Should migrate to cloud storage (AWS S3, Google Cloud Storage)
- **Database**: Should implement proper database for session management instead of file-based storage
- **Rate Limiting**: Should use Redis or similar for distributed rate limiting
- **Background Processing**: Should implement proper job queue for heavy operations
- **Monitoring**: Needs logging and monitoring integration
- **Security**: Requires proper secret key management and HTTPS

### Scalability Notes
- Current architecture supports single-instance deployment
- File-based storage and session management limit horizontal scaling
- Background cleanup runs as in-process scheduler (should be externalized for production)
- No database dependency makes initial deployment simple but limits advanced features

The system prioritizes simplicity and functionality over enterprise-grade scalability, making it ideal for prototyping and small to medium-scale deployments.

## Recent Changes (July 30, 2025)

### Advanced Features Implementation
- **Auto-Upload System**: File input now automatically uploads images on selection, with drag & drop and paste (Ctrl+V) support
- **Undo/Redo System**: Complete history tracking with Ctrl+Z/Ctrl+Y keyboard shortcuts and visual buttons
- **Live Preview Enhancement**: Real-time CSS filter preview for brightness/contrast/saturation/sharpness adjustments
- **Quality Upscaler**: Professional image upscaling targeting ~1MB output with sharpening and contrast enhancement
- **Layer System**: Local storage-based layer management with individual layer deletion and visibility toggles
- **Mobile Responsive Design**: Complete responsive layout with optimized touch interactions and accessibility features

### Technical Enhancements
- **Enhanced JavaScript**: Migrated to `app_advanced.js` with comprehensive feature set
- **Layer Management**: JSON-based layer storage in localStorage with full CRUD operations
- **History System**: 20-step undo/redo with state management and UI button controls
- **CSS Framework**: Added `style.css` with mobile-first responsive design and accessibility improvements
- **Backend Extensions**: Added `/upscale` endpoint with professional-grade image enhancement algorithms

### User Experience Improvements
- **Zero-Click Upload**: Images upload automatically when selected from gallery or desktop
- **Live Feedback**: Real-time preview of enhancement adjustments before applying
- **Touch Optimization**: Mobile-friendly form controls and button sizing
- **Keyboard Shortcuts**: Professional editing shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+V)
- **Visual Layer Management**: Intuitive layer panel with icons and controls