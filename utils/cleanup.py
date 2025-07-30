import os
import time
import threading
import schedule
from datetime import datetime, timedelta

def cleanup_old_files(directory, max_age_hours=1):
    """Remove files older than specified hours"""
    try:
        if not os.path.exists(directory):
            return
        
        current_time = time.time()
        cutoff_time = current_time - (max_age_hours * 3600)  # Convert hours to seconds
        
        deleted_count = 0
        total_size_freed = 0
        
        for filename in os.listdir(directory):
            file_path = os.path.join(directory, filename)
            
            if os.path.isfile(file_path):
                file_mtime = os.path.getmtime(file_path)
                
                if file_mtime < cutoff_time:
                    try:
                        file_size = os.path.getsize(file_path)
                        os.remove(file_path)
                        deleted_count += 1
                        total_size_freed += file_size
                        print(f"Deleted old file: {filename}")
                    except Exception as e:
                        print(f"Error deleting file {filename}: {e}")
        
        if deleted_count > 0:
            print(f"Cleanup completed: {deleted_count} files deleted, {total_size_freed / 1024 / 1024:.2f} MB freed")
        
    except Exception as e:
        print(f"Error during cleanup: {e}")

def cleanup_by_size(directory, max_size_mb=100):
    """Remove oldest files if directory exceeds max size"""
    try:
        if not os.path.exists(directory):
            return
        
        # Get all files with their modification times
        files_info = []
        total_size = 0
        
        for filename in os.listdir(directory):
            file_path = os.path.join(directory, filename)
            if os.path.isfile(file_path):
                file_size = os.path.getsize(file_path)
                file_mtime = os.path.getmtime(file_path)
                files_info.append((file_path, file_size, file_mtime))
                total_size += file_size
        
        max_size_bytes = max_size_mb * 1024 * 1024
        
        if total_size <= max_size_bytes:
            return  # No cleanup needed
        
        # Sort by modification time (oldest first)
        files_info.sort(key=lambda x: x[2])
        
        # Remove oldest files until under size limit
        deleted_count = 0
        for file_path, file_size, _ in files_info:
            if total_size <= max_size_bytes:
                break
            
            try:
                os.remove(file_path)
                total_size -= file_size
                deleted_count += 1
                print(f"Deleted for size limit: {os.path.basename(file_path)}")
            except Exception as e:
                print(f"Error deleting file for size limit: {e}")
        
        if deleted_count > 0:
            print(f"Size cleanup completed: {deleted_count} files deleted")
            
    except Exception as e:
        print(f"Error during size cleanup: {e}")

def cleanup_session_files(max_age_hours=24):
    """Clean up old session files"""
    try:
        session_dir = 'processed'
        if not os.path.exists(session_dir):
            return
        
        current_time = time.time()
        cutoff_time = current_time - (max_age_hours * 3600)
        
        for filename in os.listdir(session_dir):
            if filename.startswith('session_') and filename.endswith('.json'):
                file_path = os.path.join(session_dir, filename)
                
                if os.path.isfile(file_path):
                    file_mtime = os.path.getmtime(file_path)
                    
                    if file_mtime < cutoff_time:
                        try:
                            os.remove(file_path)
                            print(f"Deleted old session file: {filename}")
                        except Exception as e:
                            print(f"Error deleting session file {filename}: {e}")
                            
    except Exception as e:
        print(f"Error during session cleanup: {e}")

def scheduled_cleanup():
    """Perform scheduled cleanup tasks"""
    print(f"Starting scheduled cleanup at {datetime.now()}")
    
    # Clean uploads folder (1 hour)
    cleanup_old_files('uploads', max_age_hours=1)
    
    # Clean processed folder (2 hours)
    cleanup_old_files('processed', max_age_hours=2)
    
    # Clean session files (24 hours)
    cleanup_session_files(max_age_hours=24)
    
    # Size-based cleanup
    cleanup_by_size('uploads', max_size_mb=50)
    cleanup_by_size('processed', max_size_mb=100)
    
    print(f"Scheduled cleanup completed at {datetime.now()}")

def run_cleanup_scheduler():
    """Run the cleanup scheduler"""
    while True:
        schedule.run_pending()
        time.sleep(60)  # Check every minute

def start_cleanup_scheduler():
    """Start the background cleanup scheduler"""
    try:
        # Schedule cleanup every 30 minutes
        schedule.every(30).minutes.do(scheduled_cleanup)
        
        # Run initial cleanup
        scheduled_cleanup()
        
        # Start scheduler in background thread
        scheduler_thread = threading.Thread(target=run_cleanup_scheduler, daemon=True)
        scheduler_thread.start()
        
        print("Cleanup scheduler started")
        
    except Exception as e:
        print(f"Error starting cleanup scheduler: {e}")

def manual_cleanup():
    """Perform manual cleanup of all directories"""
    print("Starting manual cleanup...")
    scheduled_cleanup()
    print("Manual cleanup completed")

def get_directory_stats():
    """Get statistics about directory sizes and file counts"""
    stats = {}
    
    for directory in ['uploads', 'processed']:
        if os.path.exists(directory):
            file_count = 0
            total_size = 0
            
            for filename in os.listdir(directory):
                file_path = os.path.join(directory, filename)
                if os.path.isfile(file_path):
                    file_count += 1
                    total_size += os.path.getsize(file_path)
            
            stats[directory] = {
                'file_count': file_count,
                'total_size_mb': total_size / 1024 / 1024,
                'total_size_bytes': total_size
            }
        else:
            stats[directory] = {
                'file_count': 0,
                'total_size_mb': 0,
                'total_size_bytes': 0
            }
    
    return stats
