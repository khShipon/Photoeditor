// Advanced AI Photo Editor with all requested features
// Global variables for advanced functionality
let currentImageId = null;
let currentFilename = null;
let undoStack = [];
let redoStack = [];
let layers = [];
let originalImageData = null;
let livePreviewTimer = null;
let currentEnhancementValues = {
    brightness: 1.0,
    contrast: 1.0,
    sharpness: 1.0,
    saturation: 1.0
};

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    console.log('Advanced AI Photo Editor initialized');
    
    // Setup auto-upload functionality
    setupAutoUpload();
    
    // Setup drag and drop functionality
    setupDragAndDrop();
    
    // Setup paste functionality
    setupPasteFunctionality();
    
    // Setup keyboard shortcuts for undo/redo
    setupKeyboardShortcuts();
    
    // Load saved layers from localStorage
    loadLayersFromStorage();
    
    // Initialize enhancement value displays
    updateEnhancementDisplays();
});

// 1. AUTO-UPLOAD FUNCTIONALITY
function setupAutoUpload() {
    const fileInput = document.getElementById('imageUpload');
    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file && validateFile(file)) {
            autoUpload();
        }
    });
}

async function autoUpload() {
    const fileInput = document.getElementById('imageUpload');
    const file = fileInput.files[0];
    
    if (!file) {
        showError('Please select a file first.');
        return;
    }
    
    await autoUploadWithFile(file);
}

async function autoUploadWithFile(file) {
    if (!validateFile(file)) {
        return;
    }
    
    console.log('Starting auto-upload...');
    showProcessing('Auto-uploading image...');
    
    try {
        const formData = new FormData();
        formData.append('file', file);
        
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Upload failed: ${response.status} - ${errorText}`);
        }
        
        const result = await response.json();
        console.log('Auto-upload result:', result);
        
        if (result.success) {
            currentImageId = result.image_id;
            currentFilename = result.filename;
            
            // Clear history and layers for new image
            clearHistory();
            clearAllLayers();
            
            // Save initial state
            saveToHistory('Image uploaded');
            
            // Update UI
            updateImageInfo(result);
            await loadPreview();
            
            showSuccess('Image auto-uploaded successfully!');
        } else {
            showError(result.error || 'Auto-upload failed');
        }
    } catch (error) {
        console.error('Auto-upload error:', error);
        let errorMessage = 'Auto-upload failed';
        
        if (error.message) {
            errorMessage += ': ' + error.message;
        }
        
        showError(errorMessage);
    }
}

// 2. DRAG AND DROP FUNCTIONALITY
function setupDragAndDrop() {
    const uploadZone = document.getElementById('uploadZone');
    const body = document.body;
    
    // Prevent default drag behaviors
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        body.addEventListener(eventName, preventDefaults, false);
        uploadZone.addEventListener(eventName, preventDefaults, false);
    });
    
    // Highlight drop zone when item is dragged over it
    ['dragenter', 'dragover'].forEach(eventName => {
        uploadZone.addEventListener(eventName, highlight, false);
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
        uploadZone.addEventListener(eventName, unhighlight, false);
    });
    
    // Handle dropped files
    uploadZone.addEventListener('drop', handleDrop, false);
}

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

function highlight(e) {
    document.getElementById('uploadZone').classList.add('dragover');
}

function unhighlight(e) {
    document.getElementById('uploadZone').classList.remove('dragover');
}

function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    
    if (files.length > 0) {
        const file = files[0];
        if (validateFile(file)) {
            // Set the file to input and trigger auto-upload directly with the file
            const fileInput = document.getElementById('imageUpload');
            fileInput.files = files;
            // Pass the file directly to avoid issues with file input
            autoUploadWithFile(file);
        }
    }
}

// 3. PASTE FUNCTIONALITY
function setupPasteFunctionality() {
    document.addEventListener('paste', function(e) {
        const items = e.clipboardData.items;
        
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                const blob = items[i].getAsFile();
                if (blob) {
                    // Create a file input with the pasted image
                    const dt = new DataTransfer();
                    dt.items.add(blob);
                    document.getElementById('imageUpload').files = dt.files;
                    // Use the blob directly to avoid file input issues
                    autoUploadWithFile(blob);
                    break;
                }
            }
        }
    });
}

// 4. KEYBOARD SHORTCUTS (UNDO/REDO)
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', function(e) {
        // Ctrl+Z for undo
        if (e.ctrlKey && e.key === 'z' && !e.shiftKey) {
            e.preventDefault();
            undoAction();
        }
        
        // Ctrl+Y or Ctrl+Shift+Z for redo
        if (e.ctrlKey && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
            e.preventDefault();
            redoAction();
        }
    });
}

// UNDO/REDO SYSTEM
function saveToHistory(action) {
    if (currentImageId) {
        undoStack.push({
            imageId: currentImageId,
            action: action,
            timestamp: Date.now(),
            layers: JSON.parse(JSON.stringify(layers))
        });
        
        // Limit history size
        if (undoStack.length > 20) {
            undoStack.shift();
        }
        
        // Clear redo stack when new action is performed
        redoStack = [];
        
        updateHistoryButtons();
        saveLayersToStorage();
    }
}

function undoAction() {
    if (undoStack.length > 1) {
        const currentState = undoStack.pop();
        redoStack.push(currentState);
        
        const previousState = undoStack[undoStack.length - 1];
        if (previousState) {
            layers = JSON.parse(JSON.stringify(previousState.layers));
            refreshLayersList();
            loadPreview();
            showSuccess(`Undid: ${currentState.action}`);
        }
        
        updateHistoryButtons();
        saveLayersToStorage();
    }
}

function redoAction() {
    if (redoStack.length > 0) {
        const stateToRedo = redoStack.pop();
        undoStack.push(stateToRedo);
        
        layers = JSON.parse(JSON.stringify(stateToRedo.layers));
        refreshLayersList();
        loadPreview();
        showSuccess(`Redid: ${stateToRedo.action}`);
        
        updateHistoryButtons();
        saveLayersToStorage();
    }
}

function clearHistory() {
    undoStack = [];
    redoStack = [];
    updateHistoryButtons();
}

function updateHistoryButtons() {
    document.getElementById('undoBtn').disabled = undoStack.length <= 1;
    document.getElementById('redoBtn').disabled = redoStack.length === 0;
}

// 5. LIVE PREVIEW SYSTEM
function livePreview() {
    const brightness = parseFloat(document.getElementById('brightness').value);
    const contrast = parseFloat(document.getElementById('contrast').value);
    const sharpness = parseFloat(document.getElementById('sharpness').value);
    const saturation = parseFloat(document.getElementById('saturation').value);
    
    // Update display values
    document.getElementById('brightnessValue').textContent = brightness.toFixed(1);
    document.getElementById('contrastValue').textContent = contrast.toFixed(1);
    document.getElementById('sharpnessValue').textContent = sharpness.toFixed(1);
    document.getElementById('saturationValue').textContent = saturation.toFixed(1);
    
    // Store current values
    currentEnhancementValues = { brightness, contrast, sharpness, saturation };
    
    // Apply CSS filters for live preview
    const previewImg = document.querySelector('#imagePreview img');
    if (previewImg) {
        const filters = [
            `brightness(${brightness})`,
            `contrast(${contrast})`,
            `saturate(${saturation})`
        ];
        previewImg.style.filter = filters.join(' ');
    }
    
    // Debounce the actual processing
    clearTimeout(livePreviewTimer);
    livePreviewTimer = setTimeout(() => {
        // Only process if values have changed significantly from defaults
        const hasChanges = brightness !== 1.0 || contrast !== 1.0 || 
                          sharpness !== 1.0 || saturation !== 1.0;
        
        if (hasChanges && currentImageId) {
            // Show live preview indicator
            showProcessing('Live preview updating...', false);
        }
    }, 500);
}

function applyLiveEnhancement() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    enhanceImage();
    saveToHistory('Live enhancement applied');
}

function resetEnhancement() {
    document.getElementById('brightness').value = 1.0;
    document.getElementById('contrast').value = 1.0;
    document.getElementById('sharpness').value = 1.0;
    document.getElementById('saturation').value = 1.0;
    
    updateEnhancementDisplays();
    
    // Reset preview filters
    const previewImg = document.querySelector('#imagePreview img');
    if (previewImg) {
        previewImg.style.filter = 'none';
    }
}

function updateEnhancementDisplays() {
    document.getElementById('brightnessValue').textContent = '1.0';
    document.getElementById('contrastValue').textContent = '1.0';
    document.getElementById('sharpnessValue').textContent = '1.0';
    document.getElementById('saturationValue').textContent = '1.0';
}

// 6. LAYER SYSTEM
function addLayer(type, description, data = {}) {
    const layer = {
        id: Date.now() + Math.random(),
        type: type,
        description: description,
        data: data,
        timestamp: Date.now(),
        visible: true
    };
    
    layers.push(layer);
    refreshLayersList();
    saveLayersToStorage();
    
    return layer;
}

function removeLayer(layerId) {
    layers = layers.filter(layer => layer.id !== layerId);
    refreshLayersList();
    saveLayersToStorage();
    loadPreview();
}

function toggleLayerVisibility(layerId) {
    const layer = layers.find(l => l.id === layerId);
    if (layer) {
        layer.visible = !layer.visible;
        refreshLayersList();
        saveLayersToStorage();
        loadPreview();
    }
}

function refreshLayersList() {
    const layersList = document.getElementById('layersList');
    
    if (layers.length === 0) {
        layersList.innerHTML = `
            <div class="text-muted text-center">
                <i class="fas fa-layers fa-2x"></i>
                <p class="mt-2">No layers yet</p>
            </div>
        `;
        return;
    }
    
    layersList.innerHTML = layers.map(layer => `
        <div class="layer-item ${layer.visible ? '' : 'opacity-50'}" data-layer-id="${layer.id}">
            <div>
                <i class="fas fa-${getLayerIcon(layer.type)} me-2"></i>
                <span>${layer.description}</span>
            </div>
            <div class="layer-controls">
                <button class="btn btn-outline-secondary btn-sm" onclick="toggleLayerVisibility(${layer.id})" title="Toggle visibility">
                    <i class="fas fa-${layer.visible ? 'eye' : 'eye-slash'}"></i>
                </button>
                <button class="btn btn-outline-danger btn-sm" onclick="removeLayer(${layer.id})" title="Delete layer">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function getLayerIcon(type) {
    const icons = {
        'background-removal': 'cut',
        'background-color': 'palette',
        'enhancement': 'adjust',
        'filter': 'filter',
        'resize': 'expand-arrows-alt',
        'transform': 'sync',
        'text': 'font',
        'auto-enhance': 'magic',
        'upscale': 'expand'
    };
    return icons[type] || 'layer-group';
}

function clearAllLayers() {
    layers = [];
    refreshLayersList();
    saveLayersToStorage();
}

function saveLayersToStorage() {
    if (currentImageId) {
        localStorage.setItem(`layers_${currentImageId}`, JSON.stringify(layers));
    }
}

function loadLayersFromStorage() {
    if (currentImageId) {
        const savedLayers = localStorage.getItem(`layers_${currentImageId}`);
        if (savedLayers) {
            layers = JSON.parse(savedLayers);
            refreshLayersList();
        }
    }
}

// UPSCALER FUNCTIONALITY
async function upscaleImage() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    showProcessing('Upscaling image quality...');
    
    try {
        const response = await fetch('/upscale', {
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
            addLayer('upscale', 'Quality Upscale', { factor: '1MB target' });
            loadPreview();
            saveToHistory('Image upscaled');
            showSuccess('Image upscaled successfully!');
        } else {
            showError(result.error || 'Upscaling failed');
        }
    } catch (error) {
        console.error('Upscale error:', error);
        showError('Upscaling failed: ' + error.message);
    }
}

// ENHANCED EXISTING FUNCTIONS WITH LAYER SUPPORT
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
            addLayer('background-removal', 'Background Removed');
            loadPreview();
            saveToHistory('Background removed');
            showSuccess('Background removed successfully!');
        } else {
            showError(result.error || 'Background removal failed');
        }
    } catch (error) {
        console.error('Background removal error:', error);
        showError('Background removal failed: ' + error.message);
    }
}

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
            addLayer('background-color', `Background: ${color}`, { color });
            loadPreview();
            saveToHistory('Background color added');
            showSuccess('Background color added successfully!');
        } else {
            showError(result.error || 'Background color addition failed');
        }
    } catch (error) {
        console.error('Background color error:', error);
        showError('Background color addition failed: ' + error.message);
    }
}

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
            addLayer('enhancement', `Enhanced (B:${brightness.toFixed(1)} C:${contrast.toFixed(1)})`, {
                brightness, contrast, sharpness, saturation
            });
            
            // Reset CSS filters after applying
            const previewImg = document.querySelector('#imagePreview img');
            if (previewImg) {
                previewImg.style.filter = 'none';
            }
            
            loadPreview();
            saveToHistory('Image enhanced');
            showSuccess('Image enhanced successfully!');
        } else {
            showError(result.error || 'Image enhancement failed');
        }
    } catch (error) {
        console.error('Enhancement error:', error);
        showError('Image enhancement failed: ' + error.message);
    }
}

async function addTextOverlay() {
    if (!currentImageId) {
        showError('Please upload an image first.');
        return;
    }
    
    const text = document.getElementById('overlayText').value;
    const x = parseInt(document.getElementById('textX').value) || 50;
    const y = parseInt(document.getElementById('textY').value) || 50;
    const fontSize = parseInt(document.getElementById('fontSize').value) || 20;
    const color = document.getElementById('textColor').value;
    
    if (!text.trim()) {
        showError('Please enter text to overlay.');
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
                x: x,
                y: y,
                font_size: fontSize,
                color: color
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            addLayer('text', `Text: "${text}"`, { text, x, y, fontSize, color });
            loadPreview();
            saveToHistory('Text overlay added');
            showSuccess('Text overlay added successfully!');
            
            // Clear text input
            document.getElementById('overlayText').value = '';
        } else {
            showError(result.error || 'Text overlay failed');
        }
    } catch (error) {
        console.error('Text overlay error:', error);
        showError('Text overlay failed: ' + error.message);
    }
}

// UTILITY FUNCTIONS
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

async function loadPreview() {
    if (!currentImageId) return;
    
    console.log('Loading preview for image:', currentImageId);
    
    try {
        const response = await fetch(`/preview?image_id=${currentImageId}&t=${Date.now()}`);
        const result = await response.json();
        
        console.log('Preview response received:', result);
        
        if (result.success) {
            const previewDiv = document.getElementById('imagePreview');
            previewDiv.innerHTML = `<img src="${result.preview}" alt="Preview" class="img-fluid preview-image">`;
            
            // Enable download buttons
            document.getElementById('downloadBtn').disabled = false;
            document.getElementById('downloadJpgBtn').disabled = false;
            document.getElementById('previewBtn').disabled = false;
            
            console.log('Preview updated successfully');
        } else {
            showError('Preview generation failed: ' + (result.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Preview error:', error);
        showError('Preview loading failed: ' + error.message);
    }
}

function updateImageInfo(result) {
    document.getElementById('currentImageId').textContent = result.image_id;
    document.getElementById('currentFilename').textContent = result.filename;
    document.getElementById('currentFileSize').textContent = formatFileSize(result.file_size);
    document.getElementById('imageInfo').classList.remove('d-none');
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function showProcessing(message, hideAfter = true) {
    hideAllAlerts();
    const statusDiv = document.getElementById('processingStatus');
    statusDiv.textContent = message;
    statusDiv.classList.remove('d-none');
    
    if (hideAfter) {
        setTimeout(() => {
            statusDiv.classList.add('d-none');
        }, 3000);
    }
}

function showSuccess(message) {
    hideAllAlerts();
    const statusDiv = document.getElementById('successStatus');
    statusDiv.textContent = message;
    statusDiv.classList.remove('d-none');
    setTimeout(() => {
        statusDiv.classList.add('d-none');
    }, 3000);
}

function showError(message) {
    hideAllAlerts();
    const statusDiv = document.getElementById('errorStatus');
    statusDiv.textContent = message;
    statusDiv.classList.remove('d-none');
}

function hideAllAlerts() {
    document.getElementById('processingStatus').classList.add('d-none');
    document.getElementById('successStatus').classList.add('d-none');
    document.getElementById('errorStatus').classList.add('d-none');
}

// Color picker functionality
function showColorPicker() {
    const picker = document.getElementById('colorPicker');
    picker.classList.toggle('d-none');
}

// Download functionality
async function downloadImage(format) {
    if (!currentImageId) {
        showError('No image to download');
        return;
    }
    
    try {
        const response = await fetch(`/download?image_id=${currentImageId}&format=${format}&quality=95`);
        
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `edited_image.${format.toLowerCase()}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            showSuccess(`Image downloaded as ${format}`);
        } else {
            const result = await response.json();
            showError(result.error || 'Download failed');
        }
    } catch (error) {
        console.error('Download error:', error);
        showError('Download failed: ' + error.message);
    }
}

function refreshPreview() {
    loadPreview();
}

// Additional functions for existing features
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
    
    showProcessing('Applying filter...');
    
    try {
        const response = await fetch('/apply-filter', {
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
            addLayer('filter', `Filter: ${filterType}`, { filterType });
            loadPreview();
            saveToHistory(`${filterType} filter applied`);
            showSuccess('Filter applied successfully!');
        } else {
            showError(result.error || 'Filter application failed');
        }
    } catch (error) {
        console.error('Filter error:', error);
        showError('Filter application failed: ' + error.message);
    }
}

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
            addLayer('resize', `Resized: ${width || 'auto'}x${height || 'auto'} ${unit}`, 
                   { width, height, unit });
            loadPreview();
            saveToHistory('Image resized');
            showSuccess(`Image resized successfully to ${unit}!`);
        } else {
            showError(result.error || 'Image resizing failed');
        }
    } catch (error) {
        console.error('Resize error:', error);
        showError('Image resizing failed: ' + error.message);
    }
}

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
            addLayer('auto-enhance', 'Auto Enhanced');
            loadPreview();
            saveToHistory('Auto enhancement applied');
            showSuccess('Image auto-enhanced successfully!');
        } else {
            showError(result.error || 'Auto enhancement failed');
        }
    } catch (error) {
        console.error('Auto enhance error:', error);
        showError('Auto enhancement failed: ' + error.message);
    }
}

// Transform functions
async function flipHorizontal() {
    await transformImage(true, false, 0);
}

async function flipVertical() {
    await transformImage(false, true, 0);
}

async function rotateImage() {
    const angle = document.getElementById('rotateAngle').value;
    if (!angle) {
        showError('Please enter a rotation angle.');
        return;
    }
    await transformImage(false, false, parseFloat(angle));
}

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
            let transformDesc = [];
            if (flipH) transformDesc.push('Flip H');
            if (flipV) transformDesc.push('Flip V');
            if (angle) transformDesc.push(`Rotate ${angle}°`);
            
            addLayer('transform', `Transform: ${transformDesc.join(', ')}`, 
                   { flipH, flipV, angle });
            loadPreview();
            saveToHistory('Image transformed');
            showSuccess('Image transformed successfully!');
        } else {
            showError(result.error || 'Image transformation failed');
        }
    } catch (error) {
        console.error('Transform error:', error);
        showError('Image transformation failed: ' + error.message);
    }
}