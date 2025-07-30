import os
import shutil
import mimetypes
from werkzeug.utils import secure_filename

def allowed_file(filename, allowed_extensions):
    """Check if file has allowed extension"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in allowed_extensions

def get_file_size(file_path):
    """Get file size in bytes"""
    return os.path.getsize(file_path)

def create_directories():
    """Create necessary directories if they don't exist"""
    directories = ['uploads', 'processed', 'static']
    for directory in directories:
        os.makedirs(directory, exist_ok=True)

def clean_filename(filename):
    """Clean and secure filename"""
    return secure_filename(filename)

def get_file_extension(filename):
    """Get file extension from filename"""
    return os.path.splitext(filename)[1].lower()

def is_image_file(file_path):
    """Check if file is an image based on MIME type"""
    mime_type, _ = mimetypes.guess_type(file_path)
    return mime_type and mime_type.startswith('image/')

def copy_file(src, dst):
    """Copy file from source to destination"""
    try:
        shutil.copy2(src, dst)
        return True
    except Exception as e:
        print(f"Error copying file: {e}")
        return False

def move_file(src, dst):
    """Move file from source to destination"""
    try:
        shutil.move(src, dst)
        return True
    except Exception as e:
        print(f"Error moving file: {e}")
        return False

def delete_file(file_path):
    """Safely delete a file"""
    try:
        if os.path.exists(file_path):
            os.remove(file_path)
            return True
        return False
    except Exception as e:
        print(f"Error deleting file: {e}")
        return False

def get_directory_size(directory):
    """Calculate total size of directory"""
    total_size = 0
    for dirpath, dirnames, filenames in os.walk(directory):
        for filename in filenames:
            file_path = os.path.join(dirpath, filename)
            if os.path.exists(file_path):
                total_size += os.path.getsize(file_path)
    return total_size

def cleanup_empty_directories(directory):
    """Remove empty directories"""
    try:
        for root, dirs, files in os.walk(directory, topdown=False):
            for dir_name in dirs:
                dir_path = os.path.join(root, dir_name)
                try:
                    os.rmdir(dir_path)  # Only removes if empty
                except OSError:
                    pass  # Directory not empty
    except Exception as e:
        print(f"Error cleaning up directories: {e}")

def ensure_unique_filename(directory, filename):
    """Ensure filename is unique in directory by adding numbers if needed"""
    base_name, extension = os.path.splitext(filename)
    counter = 1
    
    while os.path.exists(os.path.join(directory, filename)):
        filename = f"{base_name}_{counter}{extension}"
        counter += 1
    
    return filename
