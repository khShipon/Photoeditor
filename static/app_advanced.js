// Advanced AI Photo Editor with streamlined image processing
let currentImageId = null;
let currentFilename = null;
let undoStack = [];
let redoStack = [];
let layers = [];
let originalImageData = null;
let livePreviewTimer = null;
let currentTool = 'move';
let cropControls = null;
let cropBox = null;
let isCropping = false;
let isResizing = false;
let isDragging = false;
let cropStartX, cropStartY, cropStartWidth, cropStartHeight;
let resizeHandle = null;
let isMovingLayer = false;
let activeLayerElement = null;
let layerOffsetX, layerOffsetY;
let currentEnhancementValues = {
    brightness: 1.0,
    contrast: 1.0,
    sharpness: 1.0,
    saturation: 1.0
};

document.addEventListener('DOMContentLoaded', function() {
    setupAutoUpload();
    setupDragAndDrop();
    setupPasteFunctionality();
    setupKeyboardShortcuts();
    loadLayersFromStorage();
    updateEnhancementDisplays();
    hideProgress();
});

// Helper to handle image responses and save to local storage if needed
async function handleImageResponse(response, options = {}) {
    // options: { action, filename, onSuccess, onError }
    if (response.ok) {
        const contentType = response.headers.get('Content-Type');
        if (contentType && contentType.startsWith('image/')) {
            // Save image to user's local storage
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = options.filename || 'processed_image.png';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            if (typeof options.onSuccess === 'function') options.onSuccess();
        } else {
            // Assume JSON response
            const result = await response.json();
            if (result.success) {
                if (typeof options.onSuccess === 'function') options.onSuccess(result);
            } else {
                if (typeof options.onError === 'function') options.onError(result.error);
            }
        }
    } else {
        if (typeof options.onError === 'function') options.onError('Request failed: ' + response.status);
    }
}

// --- Refactored Processing Functions ---

async function applyCrop() {
    if (!isCropping || !cropBox) return;
    const previewImg = document.getElementById('imagePreview').querySelector('img');
    if (!previewImg) {
        showError('Cannot apply crop: No image found.');
        return;
    }
    const originalWidth = parseInt(previewImg.dataset.originalWidth, 10);
    const originalHeight = parseInt(previewImg.dataset.originalHeight, 10);
    const previewWidth = previewImg.clientWidth;
    const previewHeight = previewImg.clientHeight;
    const scaleX = originalWidth / previewWidth;
    const scaleY = originalHeight / previewHeight;
    const cropX = Math.round(cropBox.offsetLeft * scaleX);
    const cropY = Math.round(cropBox.offsetTop * scaleY);
    const cropWidth = Math.round(cropBox.offsetWidth * scaleX);
    const cropHeight = Math.round(cropBox.offsetHeight * scaleY);
    const cropData = {
        image_id: currentImageId,
        x: cropX,
        y: cropY,
        width: cropWidth,
        height: cropHeight
    };
    showProcessing('Cropping image...');
    const response = await fetch('/crop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cropData)
    });
    await handleImageResponse(response, {
        action: 'crop',
        filename: 'cropped_image.png',
        onSuccess: () => {
            showSuccess('Image cropped and saved!');
            cleanupCropTool();
            selectTool('move');
            loadPreview();
        },
        onError: showError
    });
}

async function resizeImage() {
    if (!currentImageId) { showError('Please upload an image first.'); return; }
    const width = document.getElementById('resizeWidth').value;
    const height = document.getElementById('resizeHeight').value;
    const unit = document.getElementById('sizeUnit').value;
    if (!width && !height) { showError('Please provide at least one dimension (width or height).'); return; }
    showProcessing('Resizing image...');
    const requestData = { image_id: currentImageId, unit: unit };
    if (width) requestData.width = parseFloat(width);
    if (height) requestData.height = parseFloat(height);
    const response = await fetch('/resize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestData)
    });
    await handleImageResponse(response, {
        action: 'resize',
        filename: 'resized_image.png',
        onSuccess: () => {
            showSuccess('Image resized and saved!');
            loadPreview();
        },
        onError: showError
    });
}

async function enhanceImage() {
    if (!currentImageId) { showError('Please upload an image first.'); return; }
    const brightness = parseFloat(document.getElementById('brightness').value);
    const contrast = parseFloat(document.getElementById('contrast').value);
    const sharpness = parseFloat(document.getElementById('sharpness').value);
    const saturation = parseFloat(document.getElementById('saturation').value);
    showProcessing('Enhancing image...');
    const response = await fetch('/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            image_id: currentImageId,
            brightness, contrast, sharpness, saturation
        })
    });
    await handleImageResponse(response, {
        action: 'enhance',
        filename: 'enhanced_image.png',
        onSuccess: () => {
            showSuccess('Image enhanced and saved!');
            loadPreview();
        },
        onError: showError
    });
}

async function upscaleImage() {
    if (!currentImageId) { showError('Please upload an image first.'); return; }
    showProcessing('Upscaling image quality...');
    const response = await fetch('/upscale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_id: currentImageId })
    });
    await handleImageResponse(response, {
        action: 'upscale',
        filename: 'upscaled_image.png',
        onSuccess: () => {
            showSuccess('Image upscaled and saved!');
            loadPreview();
        },
        onError: showError
    });
}

async function transformImage(flipH = false, flipV = false, angle = 0) {
    if (!currentImageId) { showError('Please upload an image first.'); return; }
    showProcessing('Transforming image...');
    const response = await fetch('/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            image_id: currentImageId,
            flip_horizontal: flipH,
            flip_vertical: flipV,
            rotate_angle: angle
        })
    });
    await handleImageResponse(response, {
        action: 'transform',
        filename: 'transformed_image.png',
        onSuccess: () => {
            showSuccess('Image transformed and saved!');
            loadPreview();
        },
        onError: showError
    });
}

async function applyFilter() {
    if (!currentImageId) { showError('Please upload an image first.'); return; }
    const filterType = document.getElementById('filterType').value;
    if (!filterType) { showError('Please select a filter type.'); return; }
    showProcessing('Applying filter...');
    const response = await fetch('/apply-filter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_id: currentImageId, filter_type: filterType })
    });
    await handleImageResponse(response, {
        action: 'filter',
        filename: `filtered_${filterType}.png`,
        onSuccess: () => {
            showSuccess('Filter applied and image saved!');
            loadPreview();
        },
        onError: showError
    });
}

async function addTextOverlay() {
    if (!currentImageId) { showError('Please upload an image first.'); return; }
    const text = document.getElementById('overlayText').value;
    const x = parseInt(document.getElementById('textX').value) || 50;
    const y = parseInt(document.getElementById('textY').value) || 50;
    const fontSize = parseInt(document.getElementById('fontSize').value) || 20;
    const color = document.getElementById('textColor').value;
    if (!text.trim()) { showError('Please enter text to overlay.'); return; }
    showProcessing('Adding text overlay...');
    const response = await fetch('/add-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            image_id: currentImageId,
            text, x, y, font_size: fontSize, color
        })
    });
    await handleImageResponse(response, {
        action: 'text_overlay',
        filename: 'text_overlay.png',
        onSuccess: () => {
            showSuccess('Text overlay added and image saved!');
            loadPreview();
        },
        onError: showError
    });
}

async function applyLayerPositioning() {
    if (!currentImageId) { showError('No current image ID, skipping layer positioning'); return; }
    showProcessing('Applying layer positioning...');
    const response = await fetch('/apply-layers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_id: currentImageId, layers: layers })
    });
    await handleImageResponse(response, {
        action: 'apply_layers',
        filename: 'layered_image.png',
        onSuccess: () => {
            showSuccess('Layer positioning applied and image saved!');
            loadPreview();
        },
        onError: showError
    });
}

// ...existing code for UI, upload, drag/drop, paste, undo/redo, etc. remains unchanged...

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
    updateProgress(0);
    
    try {
        const formData = new FormData();
        formData.append('file', file);
        
        // Simulate progress updates
        const progressInterval = setInterval(() => {
            const currentProgress = Math.min(90, Math.random() * 100);
            updateProgress(Math.floor(currentProgress));
        }, 200);
        
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        clearInterval(progressInterval);
        updateProgress(100);
        
        if (!response.ok) {
            const errorText = await response.text();
            hideProgress();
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
            
            hideProgress();
            showSuccess('Image uploaded successfully!');
        } else {
            hideProgress();
            showError(result.error || 'Upload failed');
        }
    } catch (error) {
        hideProgress();
        console.error('Upload error:', error);
        showError('Upload failed: ' + error.message);
    }
}

// 2. DRAG AND DROP FUNCTIONALITY
function setupDragAndDrop() {
    const canvasArea = document.querySelector('.canvas-area');
    const uploadZone = document.getElementById('uploadZone');
    
    if (canvasArea) {
        canvasArea.addEventListener('dragover', preventDefaults);
        canvasArea.addEventListener('dragenter', highlight);
        canvasArea.addEventListener('dragleave', unhighlight);
        canvasArea.addEventListener('drop', handleDrop);
    }
    
    if (uploadZone) {
        uploadZone.addEventListener('dragover', preventDefaults);
        uploadZone.addEventListener('dragenter', highlight);
        uploadZone.addEventListener('dragleave', unhighlight);
        uploadZone.addEventListener('drop', handleDrop);
    }
}

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

function highlight(e) {
    const canvasArea = document.querySelector('.canvas-area');
    if (canvasArea) {
        canvasArea.style.border = '2px dashed var(--accent-blue)';
        canvasArea.style.backgroundColor = 'rgba(0, 120, 212, 0.1)';
    }
}

function unhighlight(e) {
    const canvasArea = document.querySelector('.canvas-area');
    if (canvasArea) {
        canvasArea.style.border = '';
        canvasArea.style.backgroundColor = '';
    }
}

function handleDrop(e) {
    preventDefaults(e);
    unhighlight(e);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        const file = files[0];
        if (validateFile(file)) {
            // Set the file to the file input
            const fileInput = document.getElementById('imageUpload');
            if (fileInput) {
                fileInput.files = files;
                autoUploadWithFile(file);
            }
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
        // Undo: Ctrl+Z
        if (e.ctrlKey && e.key === 'z') {
            e.preventDefault();
            undoAction();
        }
        
        // Redo: Ctrl+Y or Ctrl+Shift+Z
        if ((e.ctrlKey && e.key === 'y') || (e.ctrlKey && e.shiftKey && e.key === 'Z')) {
            e.preventDefault();
            redoAction();
        }
    });
}

function initCropTool() {
    if (!currentImageId) return;
    cropControls = document.getElementById('cropControls');
    cropBox = document.getElementById('cropBox');

    cropControls.classList.remove('d-none');
    isCropping = true;

    // Reset crop box to a default position/size
    const previewEl = document.getElementById('imagePreview').querySelector('img');
    if (!previewEl) return;

    const previewRect = previewEl.getBoundingClientRect();
    const containerRect = document.querySelector('.canvas-container').getBoundingClientRect();

    const initialSize = Math.min(previewRect.width, previewRect.height) * 0.8;
    const initialLeft = (containerRect.width - initialSize) / 2;
    const initialTop = (containerRect.height - initialSize) / 2;

    Object.assign(cropBox.style, {
        left: `${initialLeft}px`,
        top: `${initialTop}px`,
        width: `${initialSize}px`,
        height: `${initialSize}px`,
    });

    // Add event listeners for drag and resize
    cropBox.addEventListener('mousedown', dragStart);
    document.querySelectorAll('.crop-handle').forEach(handle => {
        handle.addEventListener('mousedown', resizeStart);
    });
}

function cleanupCropTool() {
    if (cropControls) {
        cropControls.classList.add('d-none');
    }
    isCropping = false;
    // Remove event listeners
    if (cropBox) {
        cropBox.removeEventListener('mousedown', dragStart);
        document.querySelectorAll('.crop-handle').forEach(handle => {
            handle.removeEventListener('mousedown', resizeStart);
        });
    }
    document.removeEventListener('mousemove', dragMove);
    document.removeEventListener('mouseup', dragEnd);
    document.removeEventListener('mousemove', resizeMove);
    document.removeEventListener('mouseup', resizeEnd);
}

function applyCrop() {
    if (!isCropping || !cropBox) return;

    const previewImg = document.getElementById('imagePreview').querySelector('img');
    if (!previewImg) {
        showError('Cannot apply crop: No image found.');
        return;
    }

    const originalWidth = parseInt(previewImg.dataset.originalWidth, 10);
    const originalHeight = parseInt(previewImg.dataset.originalHeight, 10);
    const previewWidth = previewImg.clientWidth;
    const previewHeight = previewImg.clientHeight;

    const scaleX = originalWidth / previewWidth;
    const scaleY = originalHeight / previewHeight;

    const cropX = Math.round(cropBox.offsetLeft * scaleX);
    const cropY = Math.round(cropBox.offsetTop * scaleY);
    const cropWidth = Math.round(cropBox.offsetWidth * scaleX);
    const cropHeight = Math.round(cropBox.offsetHeight * scaleY);

    const cropData = {
        image_id: currentImageId,
        x: cropX,
        y: cropY,
        width: cropWidth,
        height: cropHeight
    };

    showProcessing('Cropping image...');

    const previousState = { image_url: previewImg.src };

    fetch('/crop', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(cropData),
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showSuccess('Image cropped successfully!');
            const newState = { image_url: data.output_path };
            saveToHistory('crop', 'Crop Image', previousState, newState);
            loadPreview(); // Reload the preview with the cropped image
        } else {
            showError(data.error || 'Failed to crop image.');
        }
    })
    .catch(error => {
        console.error('Crop error:', error);
        showError('An error occurred during cropping.');
    })
    .finally(() => {
        cleanupCropTool();
        selectTool('move');
    });
}

// --- Drag Logic ---
function dragStart(e) {
    if (e.target.classList.contains('crop-handle')) return;
    e.preventDefault();
    isDragging = true;
    cropStartX = e.clientX - cropBox.offsetLeft;
    cropStartY = e.clientY - cropBox.offsetTop;
    document.addEventListener('mousemove', dragMove);
    document.addEventListener('mouseup', dragEnd);
}

function dragMove(e) {
    if (!isDragging) return;
    const newLeft = e.clientX - cropStartX;
    const newTop = e.clientY - cropStartY;
    cropBox.style.left = `${newLeft}px`;
    cropBox.style.top = `${newTop}px`;
}

function dragEnd() {
    isDragging = false;
    document.removeEventListener('mousemove', dragMove);
    document.removeEventListener('mouseup', dragEnd);
}

// --- Resize Logic ---
function resizeStart(e) {
    e.preventDefault();
    e.stopPropagation();
    isResizing = true;
    resizeHandle = e.target;
    const rect = cropBox.getBoundingClientRect();
    cropStartX = e.clientX;
    cropStartY = e.clientY;
    cropStartWidth = rect.width;
    cropStartHeight = rect.height;
    document.addEventListener('mousemove', resizeMove);
    document.addEventListener('mouseup', resizeEnd);
}

function resizeMove(e) {
    if (!isResizing) return;
    const dx = e.clientX - cropStartX;
    const dy = e.clientY - cropStartY;

    let newWidth = cropStartWidth;
    let newHeight = cropStartHeight;
    let newLeft = cropBox.offsetLeft;
    let newTop = cropBox.offsetTop;

    if (resizeHandle.id.includes('e')) {
        newWidth = cropStartWidth + dx;
    }
    if (resizeHandle.id.includes('w')) {
        newWidth = cropStartWidth - dx;
        newLeft += dx;
    }
    if (resizeHandle.id.includes('s')) {
        newHeight = cropStartHeight + dy;
    }
    if (resizeHandle.id.includes('n')) {
        newHeight = cropStartHeight - dy;
        newTop += dy;
    }

    cropBox.style.width = `${newWidth}px`;
    cropBox.style.height = `${newHeight}px`;
    cropBox.style.left = `${newLeft}px`;
    cropBox.style.top = `${newTop}px`;
}

function resizeEnd() {
    isResizing = false;
    document.removeEventListener('mousemove', resizeMove);
    document.removeEventListener('mouseup', resizeEnd);
}

function cancelCrop() {
    console.log('Canceling crop...');
    cleanupCropTool();
    selectTool('move');
}

// 7. MOVE TOOL LOGIC
function initMoveTool() {
    const layerElements = document.querySelectorAll('.layer-element');
    layerElements.forEach(el => {
        el.style.cursor = 'move';
        el.addEventListener('mousedown', layerDragStart);
    });
}

function cleanupMoveTool() {
    const layerElements = document.querySelectorAll('.layer-element');
    layerElements.forEach(el => {
        el.style.cursor = 'default';
        el.removeEventListener('mousedown', layerDragStart);
    });
}

function layerDragStart(e) {
    e.preventDefault();
    isMovingLayer = true;
    activeLayerElement = e.target;

    const previewRect = document.getElementById('imagePreview').getBoundingClientRect();
    layerOffsetX = e.clientX - activeLayerElement.getBoundingClientRect().left;
    layerOffsetY = e.clientY - activeLayerElement.getBoundingClientRect().top;

    document.addEventListener('mousemove', layerDragMove);
    document.addEventListener('mouseup', layerDragEnd);
}

function layerDragMove(e) {
    if (!isMovingLayer || !activeLayerElement) return;
    e.preventDefault();

    const previewRect = document.getElementById('imagePreview').getBoundingClientRect();
    let x = e.clientX - previewRect.left - layerOffsetX;
    let y = e.clientY - previewRect.top - layerOffsetY;

    // Constrain within the preview area
    x = Math.max(0, Math.min(x, previewRect.width - activeLayerElement.offsetWidth));
    y = Math.max(0, Math.min(y, previewRect.height - activeLayerElement.offsetHeight));

    activeLayerElement.style.left = `${x}px`;
    activeLayerElement.style.top = `${y}px`;
}

async function layerDragEnd(e) {
    if (!isMovingLayer || !activeLayerElement) return;
    isMovingLayer = false;

    const layerId = activeLayerElement.dataset.layerId;
    const layer = layers.find(l => l.id == layerId);

    if (layer) {
        const previewRect = document.getElementById('imagePreview').getBoundingClientRect();
        const newX = ((activeLayerElement.offsetLeft + layerOffsetX) / previewRect.width) * 100;
        const newY = ((activeLayerElement.offsetTop + layerOffsetY) / previewRect.height) * 100;
        
        const previousState = { layers: JSON.parse(JSON.stringify(layers)) };
        
        layer.data.x = newX;
        layer.data.y = newY;

        const newState = { layers: JSON.parse(JSON.stringify(layers)) };
        saveToHistory('layer_move', `Move Layer: ${layer.description}`, previousState, newState);
        renderLayers(); // Re-render to snap to percentage-based position
        
        // Apply layer positioning to the actual image
        await applyLayerPositioning();
    }

    activeLayerElement = null;
    document.removeEventListener('mousemove', layerDragMove);
    document.removeEventListener('mouseup', layerDragEnd);
}

function selectTool(tool) {
    // Get crop tool buttons
    const applyCropBtn = document.getElementById('applyCropBtn');
    const cancelCropBtn = document.getElementById('cancelCropBtn');
    
    currentTool = tool;
    console.log(`Tool selected: ${tool}`);
    // Cleanup previous tool
    if (currentTool === 'crop') {
        cleanupCropTool();
        // Hide crop buttons
        if (applyCropBtn) applyCropBtn.classList.add('d-none');
        if (cancelCropBtn) cancelCropBtn.classList.add('d-none');
    } else if (currentTool === 'move') {
        cleanupMoveTool();
    }

    // Initialize new tool
    if (tool === 'crop') {
        initCropTool();
        // Show crop buttons
        if (applyCropBtn) applyCropBtn.classList.remove('d-none');
        if (cancelCropBtn) cancelCropBtn.classList.remove('d-none');
    } else if (tool === 'move') {
        initMoveTool();
    }

    // Update UI button states
    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    const activeBtn = document.querySelector(`.tool-btn[onclick="selectTool('${tool}')"]`);
    if (activeBtn) {
        activeBtn.classList.add('active');
    }
}

// UNDO/REDO SYSTEM

function saveToHistory(actionType, actionDescription, previousState, newState) {
    console.log('[saveToHistory]', {actionType, actionDescription, previousState, newState});
    if (currentImageId) {
        const historyEntry = {
            type: actionType,
            description: actionDescription,
            timestamp: Date.now(),
            previousState: previousState ? JSON.parse(JSON.stringify(previousState)) : null,
            newState: newState ? JSON.parse(JSON.stringify(newState)) : null,
            layers: JSON.parse(JSON.stringify(layers)),
            enhancementValues: JSON.parse(JSON.stringify(currentEnhancementValues))
        };
        undoStack.push(historyEntry);
        if (undoStack.length > 20) {
            undoStack.shift();
        }
        redoStack = [];
        updateHistoryButtons();
        saveHistoryToStorage();
    }
}

function undoAction() {
    if (undoStack.length > 0) {
        const lastAction = undoStack.pop();
        redoStack.push(lastAction);
        restoreState(lastAction.previousState, lastAction.type, 'undo');
        if (lastAction.layers) {
            layers = JSON.parse(JSON.stringify(lastAction.layers));
            refreshLayersList();
        }
        if (lastAction.type !== 'enhancement' && lastAction.enhancementValues) {
            currentEnhancementValues = JSON.parse(JSON.stringify(lastAction.enhancementValues));
            updateEnhancementDisplays();
        }
        updateHistoryButtons();
        saveHistoryToStorage();
        showSuccess('Undo: ' + lastAction.description);
    }
}

function redoAction() {
    if (redoStack.length > 0) {
        const nextAction = redoStack.pop();
        undoStack.push(nextAction);
        restoreState(nextAction.newState, nextAction.type, 'redo');
        if (nextAction.layers) {
            layers = JSON.parse(JSON.stringify(nextAction.layers));
            refreshLayersList();
        }
        if (nextAction.type !== 'enhancement' && nextAction.enhancementValues) {
            currentEnhancementValues = JSON.parse(JSON.stringify(nextAction.enhancementValues));
            updateEnhancementDisplays();
        }
        updateHistoryButtons();
        saveHistoryToStorage();
        showSuccess('Redo: ' + nextAction.description);
    }
}

function restoreState(state, actionType, direction) {
    console.log('[restoreState]', {state, actionType, direction});
    switch (actionType) {
        case 'enhancement':
            currentEnhancementValues = direction === 'undo' ? 
                state : state;
            updateEnhancementDisplays();
            livePreview();
            break;
        case 'filter':
            if (direction === 'undo') {
                const img = document.querySelector('#imagePreview img');
                if (img) {
                    img.style.filter = '';
                }
            } else {
                applyFilterEffect(state.filterType);
            }
            break;
        case 'transform':
            applyTransformEffect(state);
            break;
        case 'background_removal':
        case 'upload':
        case 'text_overlay':
        case 'upscale':
        case 'background_color':
        case 'resize':
        case 'auto-enhance':
        case 'crop':
            loadPreview();
            break;
        case 'layer_move':
            layers = JSON.parse(JSON.stringify(state.layers));
            renderLayers();
            break;
        default:
            refreshPreview();
            break;
    }
}

function clearHistory() {
    undoStack = [];
    redoStack = [];
    updateHistoryButtons();
    if (currentImageId) {
        localStorage.removeItem(`history_${currentImageId}`);
    }
}

function updateHistoryButtons() {
    const undoBtn = document.getElementById('undoBtn');
    const redoBtn = document.getElementById('redoBtn');
    
    if (undoBtn) {
        undoBtn.disabled = undoStack.length === 0;
    }
    if (redoBtn) {
        redoBtn.disabled = redoStack.length === 0;
    }
}

function saveHistoryToStorage() {
    if (currentImageId) {
        const historyData = {
            undoStack: undoStack,
            redoStack: redoStack
        };
        localStorage.setItem(`history_${currentImageId}`, JSON.stringify(historyData));
    }
}

function loadHistoryFromStorage() {
    if (currentImageId) {
        const historyData = localStorage.getItem(`history_${currentImageId}`);
        if (historyData) {
            const parsed = JSON.parse(historyData);
            undoStack = parsed.undoStack || [];
            redoStack = parsed.redoStack || [];
        } else {
            undoStack = [];
            redoStack = [];
        }
        updateHistoryButtons();
    }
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
    // Store previous values for history
    const previousValues = {...currentEnhancementValues};
    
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
    
    // Update current values
    currentEnhancementValues = {
        brightness: 1.0,
        contrast: 1.0,
        sharpness: 1.0,
        saturation: 1.0
    };
    
    // Save to history
    saveToHistory('enhancement', 'Reset enhancements', previousValues, {...currentEnhancementValues});
}

function updateEnhancementDisplays() {
    // Update slider inputs
    document.getElementById('brightness').value = currentEnhancementValues.brightness;
    document.getElementById('contrast').value   = currentEnhancementValues.contrast;
    document.getElementById('sharpness').value  = currentEnhancementValues.sharpness;
    document.getElementById('saturation').value = currentEnhancementValues.saturation;

    // Update numeric display labels
    document.getElementById('brightnessValue').textContent = currentEnhancementValues.brightness.toFixed(1);
    document.getElementById('contrastValue').textContent   = currentEnhancementValues.contrast.toFixed(1);
    document.getElementById('sharpnessValue').textContent  = currentEnhancementValues.sharpness.toFixed(1);
    document.getElementById('saturationValue').textContent = currentEnhancementValues.saturation.toFixed(1);
}

// 6. LAYER SYSTEM
function addLayer(type, description, data = {}) {
    const layer = {
        id: Date.now() + Math.random(),
        type: type,
        description: description,
        data: {
            ...data,
            x: data.x || 50, // Default X position (percentage)
            y: data.y || 50  // Default Y position (percentage)
        },
        timestamp: Date.now(),
        visible: true,
        active: false // New property for active layer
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
    if (!layersList) return;
    
    if (layers.length === 0) {
        layersList.innerHTML = `
            <div class="layer-placeholder">
                <i class="fas fa-layers fa-2x"></i>
                <p>No layers yet</p>
            </div>
        `;
        return;
    }
    
    layersList.innerHTML = '';
    
    layers.forEach((layer, index) => {
        const layerItem = document.createElement('div');
        layerItem.className = 'layer-item';
        layerItem.dataset.layerId = layer.id;
        
        if (layer.active) {
            layerItem.classList.add('active');
        }
        
        layerItem.innerHTML = `
            <i class="${getLayerIcon(layer.type)}"></i>
            <span>${layer.description}</span>
            <div class="layer-controls">
                <button onclick="toggleLayerVisibility('${layer.id}')" title="Toggle visibility">
                    <i class="fas fa-${layer.visible ? 'eye' : 'eye-slash'}"></i>
                </button>
                <button onclick="removeLayer('${layer.id}')" title="Delete layer">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        
        layerItem.addEventListener('click', () => {
            // Remove active class from all layers
            document.querySelectorAll('.layer-item').forEach(item => {
                item.classList.remove('active');
            });
            
            // Add active class to clicked layer
            layerItem.classList.add('active');
            
            // Set this layer as active
            layers.forEach(l => l.active = false);
            layer.active = true;
        });
        
        layersList.appendChild(layerItem);
    });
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
            const upscaleData = { factor: '1MB target' };
            addLayer('upscale', 'Quality Upscale', upscaleData);
            loadPreview();
            saveToHistory('upscale', 'Image upscaled', null, upscaleData);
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
            saveToHistory('background_removal', 'Background removed', null, {});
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
            const bgColorData = { color };
            addLayer('background-color', `Background: ${color}`, bgColorData);
            loadPreview();
            saveToHistory('background_color', `Background color added: ${color}`, null, bgColorData);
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
            const enhancementData = { brightness, contrast, sharpness, saturation };
            addLayer('enhancement', `Enhanced (B:${brightness.toFixed(1)} C:${contrast.toFixed(1)})`, enhancementData);
            
            // Reset CSS filters after applying
            const previewImg = document.querySelector('#imagePreview img');
            if (previewImg) {
                previewImg.style.filter = 'none';
            }
            
            loadPreview();
            saveToHistory('enhancement', `Enhanced (B:${brightness.toFixed(1)} C:${contrast.toFixed(1)})`, null, enhancementData);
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
            const textData = { text, x, y, fontSize, color };
            addLayer('text', `Text: "${text}"`, textData);
            renderLayers(); // Render layers without full reload
            saveToHistory('text_overlay', `Text overlay added: "${text}"`, null, textData);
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
    hideProgress();
    if (!currentImageId) {
        console.log('No image to preview');
        return;
    }

    try {
        const response = await fetch(`/preview?image_id=${currentImageId}`);
        const result = await response.json();

        if (result.success) {
            const previewDiv = document.getElementById('imagePreview');
            if (previewDiv) {
                previewDiv.innerHTML = ''; // Clear previous content

                const img = document.createElement('img');
                img.src = result.preview;
                img.alt = 'Preview';
                img.style.maxWidth = '100%';
                img.style.maxHeight = '100%';
                img.style.borderRadius = '8px';
                img.style.boxShadow = '0 4px 16px rgba(0, 0, 0, 0.3)';
                
                // Store original dimensions for coordinate calculations
                img.dataset.originalWidth = result.width;
                img.dataset.originalHeight = result.height;

                img.onload = () => {
                    console.log('Image loaded successfully');
                    try {
                        renderLayers(); // Render layers on top of the image
                    } catch (error) {
                        console.error('Error rendering layers:', error);
                    }
                };

                // Handle image loading errors
                img.onerror = (error) => {
                    console.error('Image failed to load:', error);
                    showError('Image failed to load');
                };

                previewDiv.appendChild(img);
                console.log('Image added to preview div');
            }

            const downloadBtn = document.getElementById('downloadBtn');
            if (downloadBtn) {
                downloadBtn.disabled = false;
            }
            console.log('Preview updated successfully');
        } else {
            showError('Preview generation failed: ' + (result.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Preview error:', error);
        showError('Preview loading failed: ' + error.message);
    }
}

function renderLayers() {
    try {
        const previewDiv = document.getElementById('imagePreview');
        if (!previewDiv) {
            console.log('Preview div not found');
            return;
        }

        // Remove existing layer elements
        previewDiv.querySelectorAll('.layer-element').forEach(el => el.remove());

        if (!layers || layers.length === 0) {
            console.log('No layers to render');
            return;
        }

        layers.forEach(layer => {
            // Skip if layer data is missing
            if (!layer || !layer.data) {
                console.log('Skipping layer with missing data:', layer);
                return;
            }
            
            if (!layer.visible) return;

            const el = document.createElement('div');
            el.className = 'layer-element';
            el.dataset.layerId = layer.id;
            el.style.position = 'absolute';
            
            // Default positions if not provided
            const x = layer.data.x !== undefined ? layer.data.x : 50;
            const y = layer.data.y !== undefined ? layer.data.y : 50;
            
            el.style.left = `${x}%`;
            el.style.top = `${y}%`;
            el.style.transform = 'translate(-50%, -50%)'; // Center the element

            if (layer.type === 'text') {
                el.textContent = layer.data.text || '';
                el.style.fontSize = `${layer.data.fontSize || 16}px`;
                el.style.color = layer.data.color || '#000000';
                el.style.fontFamily = 'Arial, sans-serif';
                el.style.whiteSpace = 'nowrap';
                el.style.padding = '5px';
                el.style.textShadow = '1px 1px 2px rgba(0,0,0,0.5)';
            }

            previewDiv.appendChild(el);
        });
        console.log('Layers rendered successfully');
    } catch (error) {
        console.error('Error in renderLayers:', error);
    }
}

function updateImageInfo(result) {
    // Update canvas status bar
    const imageInfo = document.getElementById('imageInfo');
    if (imageInfo) {
        imageInfo.textContent = result.filename;
    }
    
    // Update canvas size
    const canvasSize = document.getElementById('canvasSize');
    if (canvasSize) {
        canvasSize.textContent = `${result.width || 0} x ${result.height || 0}`;
    }
    
    // Show image info in status
    showSuccess(`Image loaded: ${result.filename} (${formatFileSize(result.file_size)})`);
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
    if (statusDiv) {
        statusDiv.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${message}`;
        statusDiv.classList.remove('d-none');
        
        if (hideAfter) {
            setTimeout(() => {
                statusDiv.classList.add('d-none');
            }, 3000);
        }
    }
}

function showSuccess(message) {
    hideAllAlerts();
    const statusDiv = document.getElementById('successStatus');
    if (statusDiv) {
        statusDiv.textContent = message;
        statusDiv.classList.remove('d-none');
        setTimeout(() => {
            statusDiv.classList.add('d-none');
        }, 3000);
    }
}

function showError(message) {
    hideAllAlerts();
    const statusDiv = document.getElementById('errorStatus');
    if (statusDiv) {
        statusDiv.textContent = message;
        statusDiv.classList.remove('d-none');
    }
}

function hideAllAlerts() {
    const processingStatus = document.getElementById('processingStatus');
    const successStatus = document.getElementById('successStatus');
    const errorStatus = document.getElementById('errorStatus');
    
    if (processingStatus) processingStatus.classList.add('d-none');
    if (successStatus) successStatus.classList.add('d-none');
    if (errorStatus) errorStatus.classList.add('d-none');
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
            saveToHistory('filter', `${filterType} filter applied`, null, { filterType });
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
            const resizeData = { width, height, unit };
            addLayer('resize', `Resized: ${width || 'auto'}x${height || 'auto'} ${unit}`, resizeData);
            loadPreview();
            saveToHistory('resize', `Resized: ${width || 'auto'}x${height || 'auto'} ${unit}`, null, resizeData);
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
        
        if (response.ok) {
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);

            const previewDiv = document.getElementById('imagePreview');
            const img = previewDiv.querySelector('img');
            if (img) {
                img.src = url;
            }

            // Add layer for the enhanced image
            addLayer('auto-enhance', 'Face-Enhanced Auto');
            
            // Save to history before updating preview
            saveToHistory('auto-enhance', 'Face-enhanced auto-applied', null, {});
            
            showSuccess('Image auto-enhanced with face detection successfully!');

            // Update download button
            const downloadBtn = document.getElementById('downloadBtn');
            if (downloadBtn) {
                downloadBtn.onclick = () => {
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'enhanced_image.png';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                };
                downloadBtn.disabled = false;
            }

        } else {
            const result = await response.json();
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
            
            const transformData = { flipH, flipV, angle };
            addLayer('transform', `Transform: ${transformDesc.join(', ')}`, transformData);
            loadPreview();
            saveToHistory('transform', `Transform: ${transformDesc.join(', ')}`, null, transformData);
            showSuccess('Image transformed successfully!');
        } else {
            showError(result.error || 'Image transformation failed');
        }
    } catch (error) {
        console.error('Transform error:', error);
        showError('Image transformation failed: ' + error.message);
    }
}

// Missing functions referenced in HTML
function selectTool(toolName) {
    console.log('Selected tool:', toolName);
    // Remove active class from all tool buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Add active class to clicked button
    event.target.closest('.tool-btn').classList.add('active');
    
    // Store selected tool
    window.selectedTool = toolName;
}

function zoomIn() {
    const zoomLevel = document.querySelector('.zoom-level');
    let currentZoom = parseInt(zoomLevel.textContent);
    currentZoom = Math.min(currentZoom + 25, 400);
    zoomLevel.textContent = currentZoom + '%';
    
    // Apply zoom to canvas
    const canvas = document.querySelector('.canvas-preview');
    if (canvas) {
        canvas.style.transform = `scale(${currentZoom / 100})`;
    }
}

function zoomOut() {
    const zoomLevel = document.querySelector('.zoom-level');
    let currentZoom = parseInt(zoomLevel.textContent);
    currentZoom = Math.max(currentZoom - 25, 25);
    zoomLevel.textContent = currentZoom + '%';
    
    // Apply zoom to canvas
    const canvas = document.querySelector('.canvas-preview');
    if (canvas) {
        canvas.style.transform = `scale(${currentZoom / 100})`;
    }
}

function fitToScreen() {
    const zoomLevel = document.querySelector('.zoom-level');
    zoomLevel.textContent = '100%';
    
    // Reset zoom to canvas
    const canvas = document.querySelector('.canvas-preview');
    if (canvas) {
        canvas.style.transform = 'scale(1)';
    }
}

function saveProject() {
    console.log('Saving project...');
    showProcessing('Saving project...');
    
    // Save current state to localStorage
    const projectData = {
        imageId: currentImageId,
        filename: currentFilename,
        layers: layers,
        undoStack: undoStack,
        enhancementValues: currentEnhancementValues,
        timestamp: new Date().toISOString()
    };
    
    localStorage.setItem('photoEditorProject', JSON.stringify(projectData));
    
    setTimeout(() => {
        showSuccess('Project saved successfully!');
    }, 1000);
}

function addNewLayer() {
    const layerName = prompt('Enter layer name:');
    if (layerName) {
        // Call the existing addLayer function with parameters
        const layerId = 'layer_' + Date.now();
        const newLayer = {
            id: layerId,
            type: 'custom',
            description: layerName,
            data: {},
            timestamp: Date.now(),
            visible: true,
            active: false
        };
        
        layers.push(newLayer);
        refreshLayersList();
        saveLayersToStorage();
    }
}

function deleteLayer() {
    const activeLayer = document.querySelector('.layer-item.active');
    if (activeLayer) {
        const layerId = activeLayer.dataset.layerId;
        removeLayer(layerId);
    } else {
        showError('No layer selected');
    }
}

function rotateLeft() {
    const rotateInput = document.getElementById('rotateAngle');
    let currentAngle = parseInt(rotateInput.value) || 0;
    currentAngle -= 90;
    rotateInput.value = currentAngle;
    rotateImage();
}

function rotateRight() {
    const rotateInput = document.getElementById('rotateAngle');
    let currentAngle = parseInt(rotateInput.value) || 0;
    currentAngle += 90;
    rotateInput.value = currentAngle;
    rotateImage();
}

function updateAdjustment(type) {
    const value = document.getElementById(type).value;
    const previousValues = {...currentEnhancementValues};
    
    document.getElementById(type + 'Value').textContent = value;
    
    // Update global enhancement values
    currentEnhancementValues[type] = parseFloat(value);
    
    // Save to history
    const newValues = {...currentEnhancementValues};
    saveToHistory('enhancement', `${type} adjusted to ${value}`, previousValues, newValues);
    
    // Apply live preview
    livePreview();
}

// Enhanced live preview function
function livePreview() {
    if (livePreviewTimer) {
        clearTimeout(livePreviewTimer);
    }
    
    livePreviewTimer = setTimeout(() => {
        const preview = document.getElementById('imagePreview');
        const img = preview.querySelector('img');
        
        if (img) {
            const brightness = currentEnhancementValues.brightness;
            const contrast = currentEnhancementValues.contrast;
            const saturation = currentEnhancementValues.saturation;
            const sharpness = currentEnhancementValues.sharpness;
            
            img.style.filter = `
                brightness(${brightness}) 
                contrast(${contrast}) 
                saturate(${saturation}) 
                blur(${1 - sharpness}px)
            `;
        }
    }, 100);
}

// Enhanced progress bar functionality with better hiding
function updateProgress(percent) {
    const progressContainer = document.getElementById('uploadProgress');
    const progressFill = progressContainer?.querySelector('.progress-fill');
    const progressText = progressContainer?.querySelector('.progress-text');
    
    if (progressContainer && progressFill) {
        progressContainer.classList.remove('d-none');
        progressFill.style.width = percent + '%';
        
        if (progressText) {
            progressText.textContent = `Uploading... ${percent}%`;
        }
    }
}

function hideProgress() {
    forceHideProgress();
}

// Enhanced undo/redo functions
function undoAction() {
    if (undoStack.length > 0) {
        const lastAction = undoStack.pop();
        redoStack.push(lastAction);
        
        // Apply the undo action
        applyUndoRedoAction(lastAction, 'undo');
        
        updateHistoryButtons();
        showSuccess('Undo: ' + lastAction.description);
    }
}

function redoAction() {
    if (redoStack.length > 0) {
        const nextAction = redoStack.pop();
        undoStack.push(nextAction);
        
        // Apply the redo action
        applyUndoRedoAction(nextAction, 'redo');
        
        updateHistoryButtons();
        showSuccess('Redo: ' + nextAction.description);
    }
}



function applyFilterEffect(filterType) {
    const img = document.querySelector('#imagePreview img');
    if (!img) return;
    
    switch (filterType) {
        case 'grayscale':
            img.style.filter = 'grayscale(100%)';
            break;
        case 'sepia':
            img.style.filter = 'sepia(100%)';
            break;
        case 'blur':
            img.style.filter = 'blur(2px)';
            break;
        case 'sharpen':
            img.style.filter = 'contrast(150%) brightness(110%)';
            break;
        case 'gaussian_blur':
            img.style.filter = 'blur(4px)';
            break;
    }
}

function applyTransformEffect(transform) {
    const img = document.querySelector('#imagePreview img');
    if (!img) return;
    
    let transformString = '';
    
    if (transform.flipH) {
        transformString += 'scaleX(-1) ';
    }
    if (transform.flipV) {
        transformString += 'scaleY(-1) ';
    }
    if (transform.angle) {
        transformString += `rotate(${transform.angle}deg) `;
    }
    
    img.style.transform = transformString;
}

// Force hide progress overlay completely
function forceHideProgress() {
    const progressContainer = document.getElementById('uploadProgress');
    if (progressContainer) {
        progressContainer.style.display = 'none';
        progressContainer.classList.add('d-none');
        
        // Reset all progress elements
        const progressFill = progressContainer.querySelector('.progress-fill');
        if (progressFill) {
            progressFill.style.width = '0%';
        }
        
        const progressText = progressContainer.querySelector('.progress-text');
        if (progressText) {
            progressText.textContent = '';
        }
    }
}

// Add a global function to manually hide progress (for debugging)
window.hideProgressOverlay = function() {
    forceHideProgress();
    console.log('Progress overlay manually hidden');
};

// Force hide progress on page load and after a delay
document.addEventListener('DOMContentLoaded', function() {
    forceHideProgress();
    
    // Also hide after a short delay to ensure it's gone
    setTimeout(() => {
        forceHideProgress();
    }, 100);
    
    // Hide again after 1 second to be absolutely sure
    setTimeout(() => {
        forceHideProgress();
    }, 1000);
});

// Apply layer positioning to the actual image
async function applyLayerPositioning() {
    if (!currentImageId) {
        console.warn('No current image ID, skipping layer positioning');
        return;
    }
    
    try {
        console.log('Applying layer positioning to image:', currentImageId);
        
        const response = await fetch('/apply-layers', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                image_id: currentImageId,
                layers: layers
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            console.log('Layer positioning applied successfully');
            // Reload the preview to show the updated image
            await loadPreview();
        } else {
            console.error('Failed to apply layer positioning:', result.error);
            showError('Failed to apply layer positioning: ' + result.error);
        }
    } catch (error) {
        console.error('Error applying layer positioning:', error);
        showError('Error applying layer positioning: ' + error.message);
    }
}
