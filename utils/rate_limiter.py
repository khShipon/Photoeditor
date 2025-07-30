from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import time
import json
import os

# Create limiter instance
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["200 per day", "50 per hour"],
    storage_uri="memory://",
)

class SimpleRateLimiter:
    """Simple file-based rate limiter for development"""
    
    def __init__(self, rate_file='rate_limits.json'):
        self.rate_file = rate_file
        self.limits = {}
        self.load_limits()
    
    def load_limits(self):
        """Load rate limits from file"""
        try:
            if os.path.exists(self.rate_file):
                with open(self.rate_file, 'r') as f:
                    self.limits = json.load(f)
        except Exception:
            self.limits = {}
    
    def save_limits(self):
        """Save rate limits to file"""
        try:
            with open(self.rate_file, 'w') as f:
                json.dump(self.limits, f)
        except Exception:
            pass
    
    def is_allowed(self, identifier, max_requests=10, window_minutes=1):
        """Check if request is allowed for given identifier"""
        current_time = time.time()
        window_seconds = window_minutes * 60
        
        if identifier not in self.limits:
            self.limits[identifier] = []
        
        # Remove old requests outside the window
        self.limits[identifier] = [
            req_time for req_time in self.limits[identifier]
            if current_time - req_time < window_seconds
        ]
        
        # Check if limit exceeded
        if len(self.limits[identifier]) >= max_requests:
            return False
        
        # Add current request
        self.limits[identifier].append(current_time)
        self.save_limits()
        
        return True
    
    def get_remaining_requests(self, identifier, max_requests=10, window_minutes=1):
        """Get number of remaining requests for identifier"""
        current_time = time.time()
        window_seconds = window_minutes * 60
        
        if identifier not in self.limits:
            return max_requests
        
        # Count recent requests
        recent_requests = [
            req_time for req_time in self.limits[identifier]
            if current_time - req_time < window_seconds
        ]
        
        return max(0, max_requests - len(recent_requests))
    
    def reset_limits(self, identifier=None):
        """Reset limits for specific identifier or all"""
        if identifier:
            self.limits.pop(identifier, None)
        else:
            self.limits.clear()
        self.save_limits()

# Global rate limiter instance
simple_limiter = SimpleRateLimiter()

def check_rate_limit(identifier, max_requests=10, window_minutes=1):
    """Check rate limit for identifier"""
    return simple_limiter.is_allowed(identifier, max_requests, window_minutes)

def get_rate_limit_info(identifier, max_requests=10, window_minutes=1):
    """Get rate limit information"""
    remaining = simple_limiter.get_remaining_requests(identifier, max_requests, window_minutes)
    return {
        'remaining': remaining,
        'limit': max_requests,
        'window_minutes': window_minutes
    }

def cleanup_old_limits():
    """Cleanup old rate limit entries"""
    try:
        current_time = time.time()
        cleaned_limits = {}
        
        for identifier, requests in simple_limiter.limits.items():
            # Keep only requests from last 24 hours
            recent_requests = [
                req_time for req_time in requests
                if current_time - req_time < 86400  # 24 hours
            ]
            if recent_requests:
                cleaned_limits[identifier] = recent_requests
        
        simple_limiter.limits = cleaned_limits
        simple_limiter.save_limits()
        
    except Exception as e:
        print(f"Error cleaning up rate limits: {e}")
