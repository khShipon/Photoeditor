// Global variables
let currentImageId = null;
let currentFilename = null;

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    console.log('AI Photo Editor initialized');
    
    // Add event listeners
    document.getElementById('imageUpload').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            validateFile(file);
        }
    });
    
    // Add drag and drop functionality
    setupDragAndDrop();
});

// File validation
function validateFile(file) {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    
    if (!allowedTypes.includes(file.type)) {
        showError('Invalid file type. Please select PNG, JPG, or JPEG files only.');
        return false;
    }
    
    if (file.size > maxSize) {
        showError('File size too large. Maximum size is 10MB.');
        return false;
    }
    
    return true;
}

// Setup drag and drop
function setupDragAndDrop() {
    const dropZone = document.getElementById('imagePreview');
    
    dropZone.addEventListener('dragover', function(e) {
        e.preventDefault();
        dropZone.style.borderColor = 'var(--bs-primary)';
        dropZone.style.backgroundColor = 'rgba(var(--bs-primary-rgb), 0.1)';
    });
    
    dropZone.addEventListener('dragleave', function(e) {
        e.preventDefault();
        dropZone.style.borderColor = 'var(--bs-gray-600)';
        dropZone.style.backgroundColor = 'var(--bs-gray-900)';
    });
    
    dropZone.addEventListener('drop', function(e) {
        e.preventDefault();
        dropZone.style.borderColor = 'var(--bs-gray-600)';
        dropZone.style.backgroundColor = 'var(--bs-gray-900)';
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            const file = files[0];
            if (validateFile(file)) {
                document.getElementById('imageUpload').files = files;
                uploadImage();
            }
        }
    });
}

// Upload image
async function uploadImage() {
    const fileInput = document.getElementById('imageUpload');
    const file = fileInput.files[0];
    
    if (!file) {
        showError('Please select a file to upload.');
        return;
    }
    
    if (!validateFile(file)) {
        return;
    }
    
    const formData = new FormData();
    formData.append('file', file);
    
    showProcessing('Uploading image...');
    showProgress(0);
    
    try {
        console.log('Starting upload...');
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        console.log('Upload response:', response);
        const result = await response.json();
        console.log('Upload result:', result);
        
        if (result.success) {
            currentImageId = result.image_id;
            currentFilename = result.filename;
            
            // Update UI
            updateImageInfo(result);
            enableTools();
            loadPreview();
            
            showSuccess('Image uploaded successfully!');
        } else {
            showError(result.error || 'Upload failed');
        }
    } catch (error) {
        console.error('Upload error:', error);
        showError('Upload failed: ' + error.message);
    } finally {
        hideProgress();
    }
}

// Update image info display
function updateImageInfo(imageData) {
    document.getElementById('currentImageId').textContent = imageData.image_id;
    document.getElementById('currentFilename').textContent = imageData.filename;
    document.getElementById('currentFileSize').textContent = formatFileSize(imageData.file_size);
    document.getElementById('imageInfo').classList.remove('d-none');
}

// Enable processing tools
function enableTools() {
    const buttons = ['downloadBtn', 'downloadJpgBtn', 'previewBtn'];
    buttons.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.disabled = false;
        }
    });
}

// Load image preview
async function loadPreview() {
    if (!currentImageId) return;
    
    try {
        console.log('Loading preview for image:', currentImageId);
        const response = await fetch(`/preview?image_id=${currentImageId}&t=${Date.now()}`);
        const result = await response.json();
        console.log('Preview response received');
        
        if (result.success) {
            displayPreview(result.preview);
            console.log('Preview updated successfully');
        } else {
            showError('Failed to load preview');
        }
    } catch (error) {
        console.error('Preview error:', error);
        showError('Failed to load preview');
    }
}

// Display image preview
function displayPreview(base64Data) {
    const previewDiv = document.getElementById('imagePreview');
    previewDiv.innerHTML = `<img src="${base64Data}" alt="Image Preview" class="img-fluid">`;
}

// Background removal
async function removeBackground() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    showProcessing('Removing background...');
    
    try {
        const response = await fetch('/remove-bg', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                image_id: currentImageId
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            console.log('Background removal successful, refreshing preview...');
            loadPreview();
            showSuccess('Background removed successfully!');
        } else {
            showError(result.error || 'Background removal failed');
        }
    } catch (error) {
        console.error('Background removal error:', error);
        showError('Background removal failed: ' + error.message);
    }
}

// Show color picker
function showColorPicker() {
    const colorPicker = document.getElementById('colorPicker');
    colorPicker.classList.toggle('d-none');
}

// Add background color
async function addBackgroundColor() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    const color = document.getElementById('bgColor').value;
    
    showProcessing('Adding background color...');
    
    try {
        const response = await fetch('/add-bg-color', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                image_id: currentImageId,
                color: color
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            loadPreview();
            showSuccess('Background color added successfully!');
        } else {
            showError(result.error || 'Adding background color failed');
        }
    } catch (error) {
        console.error('Background color error:', error);
        showError('Adding background color failed: ' + error.message);
    }
}

// Enhance image
async function enhanceImage() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    const brightness = parseFloat(document.getElementById('brightness').value);
    const contrast = parseFloat(document.getElementById('contrast').value);
    const sharpness = parseFloat(document.getElementById('sharpness').value);
    const saturation = parseFloat(document.getElementById('saturation').value);
    
    showProcessing('Enhancing image...');
    
    try {
        const response = await fetch('/enhance', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                image_id: currentImageId,
                brightness: brightness,
                contrast: contrast,
                sharpness: sharpness,
                saturation: saturation
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            loadPreview();
            showSuccess('Image enhanced successfully!');
        } else {
            showError(result.error || 'Image enhancement failed');
        }
    } catch (error) {
        console.error('Enhancement error:', error);
        showError('Image enhancement failed: ' + error.message);
    }
}

// Apply filter
async function applyFilter() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    const filterType = document.getElementById('filterType').value;
    
    if (!filterType) {
        showError('Please select a filter type.');
        return;
    }
    
    showProcessing(`Applying ${filterType} filter...`);
    
    try {
        const response = await fetch('/filter', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                image_id: currentImageId,
                filter_type: filterType
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            loadPreview();
            showSuccess(`${filterType} filter applied successfully!`);
        } else {
            showError(result.error || 'Filter application failed');
        }
    } catch (error) {
        console.error('Filter error:', error);
        showError('Filter application failed: ' + error.message);
    }
}

// Resize image
async function resizeImage() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    const width = document.getElementById('resizeWidth').value;
    const height = document.getElementById('resizeHeight').value;
    const unit = document.getElementById('sizeUnit').value;
    
    if (!width && !height) {
        showError('Please provide at least one dimension (width or height).');
        return;
    }
    
    showProcessing('Resizing image...');
    
    try {
        const requestData = { 
            image_id: currentImageId,
            unit: unit
        };
        if (width) requestData.width = parseFloat(width);
        if (height) requestData.height = parseFloat(height);
        
        const response = await fetch('/resize', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            loadPreview();
            showSuccess(`Image resized successfully to ${unit}!`);
        } else {
            showError(result.error || 'Image resizing failed');
        }
    } catch (error) {
        console.error('Resize error:', error);
        showError('Image resizing failed: ' + error.message);
    }
}

// Auto enhance image
async function autoEnhance() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    showProcessing('Auto-enhancing image...');
    
    try {
        const response = await fetch('/auto-enhance', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                image_id: currentImageId
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            loadPreview();
            showSuccess('Image auto-enhanced successfully!');
        } else {
            showError(result.error || 'Auto enhancement failed');
        }
    } catch (error) {
        console.error('Auto enhance error:', error);
        showError('Auto enhancement failed: ' + error.message);
    }
}

// Flip horizontal
async function flipHorizontal() {
    await transformImage(true, false, 0);
}

// Flip vertical
async function flipVertical() {
    await transformImage(false, true, 0);
}

// Rotate image
async function rotateImage() {
    const angle = document.getElementById('rotateAngle').value;
    if (!angle) {
        showError('Please enter a rotation angle.');
        return;
    }
    await transformImage(false, false, parseFloat(angle));
}

// Transform image
async function transformImage(flipH = false, flipV = false, angle = 0) {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    showProcessing('Transforming image...');
    
    try {
        const response = await fetch('/transform', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                image_id: currentImageId,
                flip_horizontal: flipH,
                flip_vertical: flipV,
                rotate_angle: angle
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            loadPreview();
            showSuccess('Image transformed successfully!');
        } else {
            showError(result.error || 'Image transformation failed');
        }
    } catch (error) {
        console.error('Transform error:', error);
        showError('Image transformation failed: ' + error.message);
    }
}

// Add text overlay
async function addTextOverlay() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    const text = document.getElementById('overlayText').value;
    const x = document.getElementById('textX').value;
    const y = document.getElementById('textY').value;
    const fontSize = document.getElementById('fontSize').value;
    const color = document.getElementById('textColor').value;
    
    if (!text || !x || !y) {
        showError('Please fill in all text overlay fields.');
        return;
    }
    
    showProcessing('Adding text overlay...');
    
    try {
        const response = await fetch('/add-text', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                image_id: currentImageId,
                text: text,
                x: parseInt(x),
                y: parseInt(y),
                font_size: parseInt(fontSize),
                color: color,
                font_style: 'arial'
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            loadPreview();
            showSuccess('Text overlay added successfully!');
        } else {
            showError(result.error || 'Text overlay failed');
        }
    } catch (error) {
        console.error('Text overlay error:', error);
        showError('Text overlay failed: ' + error.message);
    }
}

// Download image
async function downloadImage(format) {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    try {
        const response = await fetch(`/download?image_id=${currentImageId}&format=${format}&quality=95`);
        
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${currentImageId}.${format.toLowerCase()}`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            
            showSuccess(`Image downloaded as ${format}!`);
        } else {
            const result = await response.json();
            showError(result.error || 'Download failed');
        }
    } catch (error) {
        console.error('Download error:', error);
        showError('Download failed: ' + error.message);
    }
}

// Refresh preview
function refreshPreview() {
    if (currentImageId) {
        loadPreview();
    }
}

// Utility functions
function showProcessing(message) {
    hideAllStatus();
    const status = document.getElementById('processingStatus');
    status.textContent = message;
    status.classList.remove('d-none');
}

function showSuccess(message) {
    hideAllStatus();
    const status = document.getElementById('successStatus');
    status.textContent = message;
    status.classList.remove('d-none');
    
    // Auto-hide after 3 seconds
    setTimeout(() => {
        status.classList.add('d-none');
    }, 3000);
}

function showError(message) {
    hideAllStatus();
    const status = document.getElementById('errorStatus');
    status.textContent = message;
    status.classList.remove('d-none');
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        status.classList.add('d-none');
    }, 5000);
}

function hideAllStatus() {
    const statuses = ['processingStatus', 'successStatus', 'errorStatus'];
    statuses.forEach(id => {
        document.getElementById(id).classList.add('d-none');
    });
}

function showProgress(percent) {
    const progress = document.getElementById('uploadProgress');
    const bar = progress.querySelector('.progress-bar');
    progress.classList.remove('d-none');
    bar.style.width = percent + '%';
}

function hideProgress() {
    document.getElementById('uploadProgress').classList.add('d-none');
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Reset sliders to default values
function resetEnhancementSliders() {
    document.getElementById('brightness').value = 1;
    document.getElementById('contrast').value = 1;
    document.getElementById('sharpness').value = 1;
    document.getElementById('saturation').value = 1;
}

// Clear form inputs
function clearInputs() {
    document.getElementById('resizeWidth').value = '';
    document.getElementById('resizeHeight').value = '';
    document.getElementById('rotateAngle').value = '';
    document.getElementById('overlayText').value = '';
    document.getElementById('textX').value = '';
    document.getElementById('textY').value = '';
    document.getElementById('filterType').value = '';
}
