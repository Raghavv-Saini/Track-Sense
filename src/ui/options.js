/**
 * @fileoverview Options page script - manage gesture configuration
 */

let configuration = null;

// Initialize on load
document.addEventListener('DOMContentLoaded', async () => {
  await loadConfiguration();
  setupEventListeners();
  renderGestures();
  updatePresetStates();
});

/**
 * Load configuration from storage
 */
async function loadConfiguration() {
  const result = await chrome.storage.sync.get(['gesture_configuration', 'extension_settings']);
  
  if (result.gesture_configuration) {
    configuration = result.gesture_configuration;
  } else {
    configuration = createDefaultConfiguration();
    // Save default configuration
    await chrome.storage.sync.set({ gesture_configuration: configuration });
  }
}

/**
 * Save configuration to storage
 */
async function saveConfiguration() {
  await chrome.storage.sync.set({ 
    gesture_configuration: configuration
  });
  showStatus('Configuration saved successfully!', 'success');
  
  // Notify service worker to reload config
  chrome.runtime.sendMessage({
    type: 'RELOAD_CONFIG'
  }).catch(() => {});
}

/**
 * Create default configuration
 */
function createDefaultConfiguration() {
  return {
    version: '1.0',
    globalGestures: [],
    siteSpecificGestures: {},
    settings: {
      enabled: true,
      debugMode: false
    }
  };
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Preset cards
  document.querySelectorAll('.preset-card').forEach(card => {
    card.addEventListener('click', () => {
      const site = card.dataset.site;
      installPreset(site);
    });
  });
  
  // Add gesture button
  document.getElementById('addGestureBtn').addEventListener('click', () => {
    document.getElementById('addGestureForm').classList.add('active');
  });
  
  // Cancel add gesture
  document.getElementById('cancelAddBtn').addEventListener('click', () => {
    document.getElementById('addGestureForm').classList.remove('active');
    document.getElementById('gestureForm').reset();
  });
  
  // Gesture form submit
  document.getElementById('gestureForm').addEventListener('submit', (e) => {
    e.preventDefault();
    addGesture();
  });
  
  // Action type change - update parameter placeholder
  document.getElementById('actionType').addEventListener('change', (e) => {
    updateActionParamPlaceholder(e.target.value);
  });
}

/**
 * Update action parameter placeholder based on action type
 */
function updateActionParamPlaceholder(actionType) {
  const paramInput = document.getElementById('actionParam');
  const placeholders = {
    navigate: 'back, forward, reload',
    scroll: 'up, down, top, bottom',
    tab: 'new, close, next, prev',
    script: 'JavaScript code to execute',
    media: 'play, pause, mute, volumeUp, volumeDown'
  };
  paramInput.placeholder = placeholders[actionType] || '';
}

/**
 * Install preset gestures for a site
 */
async function installPreset(site) {
  const presets = getPresetsForSite(site);
  
  if (!configuration.siteSpecificGestures[site]) {
    configuration.siteSpecificGestures[site] = [];
  }
  
  // Add presets (avoid duplicates)
  for (const preset of presets) {
    const exists = configuration.siteSpecificGestures[site].some(
      g => g.id === preset.id
    );
    if (!exists) {
      configuration.siteSpecificGestures[site].push(preset);
    }
  }
  
  await saveConfiguration();
  renderGestures();
  updatePresetStates();
}

/**
 * Get preset gestures for a site
 */
function getPresetsForSite(site) {
  const presets = {
    'youtube.com': [
      {
        id: 'youtube-play-pause',
        name: 'Play/Pause',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'right',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'media',
          parameters: { command: 'playPause' }
        }
      },
      {
        id: 'youtube-volume-up',
        name: 'Volume Up',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'up',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'media',
          parameters: { command: 'volumeUp' }
        }
      },
      {
        id: 'youtube-volume-down',
        name: 'Volume Down',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'down',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'media',
          parameters: { command: 'volumeDown' }
        }
      },
      {
        id: 'youtube-mute',
        name: 'Mute',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'left',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'media',
          parameters: { command: 'mute' }
        }
      }
    ],
    'github.com': [
      {
        id: 'github-back',
        name: 'Go Back',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'left',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'navigate',
          parameters: { direction: 'back' }
        }
      },
      {
        id: 'github-forward',
        name: 'Go Forward',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'right',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'navigate',
          parameters: { direction: 'forward' }
        }
      },
      {
        id: 'github-scroll-top',
        name: 'Scroll to Top',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'up',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'scroll',
          parameters: { direction: 'top' }
        }
      },
      {
        id: 'github-scroll-bottom',
        name: 'Scroll to Bottom',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'down',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'scroll',
          parameters: { direction: 'bottom' }
        }
      }
    ],
    'gmail.com': [
      {
        id: 'gmail-archive',
        name: 'Archive',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'right',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'script',
          parameters: { code: 'document.querySelector("[data-tooltip=Archive]")?.click()' }
        }
      },
      {
        id: 'gmail-delete',
        name: 'Delete',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'left',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'script',
          parameters: { code: 'document.querySelector("[data-tooltip=Delete]")?.click()' }
        }
      },
      {
        id: 'gmail-mark-read',
        name: 'Mark as Read',
        type: 'swipe',
        fingerCount: 1,
        modifiers: { alt: true, ctrl: false, shift: false, meta: false },
        parameters: {
          direction: 'down',
          minDistance: 100,
          maxDuration: 500
        },
        action: {
          type: 'script',
          parameters: { code: 'document.querySelector("[data-tooltip*=Read]")?.click()' }
        }
      }
    ]
  };
  
  return presets[site] || [];
}

/**
 * Update preset card states
 */
function updatePresetStates() {
  document.querySelectorAll('.preset-card').forEach(card => {
    const site = card.dataset.site;
    const hasGestures = configuration.siteSpecificGestures[site]?.length > 0;
    card.classList.toggle('installed', hasGestures);
  });
}

/**
 * Add a new gesture
 */
function addGesture() {
  const site = document.getElementById('gestureSite').value.trim();
  const direction = document.getElementById('gestureDirection').value;
  const modAlt = document.getElementById('modAlt').checked;
  const modCtrl = document.getElementById('modCtrl').checked;
  const modShift = document.getElementById('modShift').checked;
  const actionType = document.getElementById('actionType').value;
  const actionParam = document.getElementById('actionParam').value.trim();
  
  // Create gesture object
  const gesture = {
    id: `custom-${Date.now()}`,
    name: `Custom ${direction} gesture`,
    type: 'swipe',
    fingerCount: 1,
    modifiers: {
      alt: modAlt,
      ctrl: modCtrl,
      shift: modShift,
      meta: false
    },
    parameters: {
      direction: direction,
      minDistance: 100,
      maxDuration: 500
    },
    action: {
      type: actionType,
      parameters: getActionParameters(actionType, actionParam)
    }
  };
  
  // Add to configuration
  if (site) {
    if (!configuration.siteSpecificGestures[site]) {
      configuration.siteSpecificGestures[site] = [];
    }
    configuration.siteSpecificGestures[site].push(gesture);
  } else {
    configuration.globalGestures.push(gesture);
  }
  
  saveConfiguration();
  renderGestures();
  
  // Reset form
  document.getElementById('addGestureForm').classList.remove('active');
  document.getElementById('gestureForm').reset();
}

/**
 * Get action parameters based on type
 */
function getActionParameters(actionType, paramValue) {
  const paramMap = {
    navigate: { direction: paramValue },
    scroll: { direction: paramValue },
    tab: { action: paramValue },
    script: { code: paramValue },
    media: { command: paramValue }
  };
  return paramMap[actionType] || {};
}

/**
 * Render all gestures
 */
function renderGestures() {
  const listEl = document.getElementById('gestureList');
  const allGestures = [];
  
  // Collect all gestures
  configuration.globalGestures.forEach(g => {
    allGestures.push({ ...g, site: 'All sites' });
  });
  
  Object.entries(configuration.siteSpecificGestures).forEach(([site, gestures]) => {
    gestures.forEach(g => {
      allGestures.push({ ...g, site });
    });
  });
  
  if (allGestures.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No gestures configured. Add one or install a preset!</div>';
    return;
  }
  
  listEl.innerHTML = allGestures.map(gesture => `
    <div class="gesture-item">
      <div class="gesture-info">
        <div class="gesture-name">${gesture.name || 'Unnamed gesture'}</div>
        <div class="gesture-pattern">${formatPattern(gesture)}</div>
        <div class="gesture-action">${formatAction(gesture.action)}</div>
        <div class="gesture-site">${gesture.site}</div>
      </div>
      <div class="gesture-actions">
        <button class="danger" onclick="deleteGesture('${gesture.id}', '${gesture.site}')">Delete</button>
      </div>
    </div>
  `).join('');
}

/**
 * Delete a gesture
 */
window.deleteGesture = function(gestureId, site) {
  if (!confirm('Delete this gesture?')) return;
  
  if (site === 'All sites') {
    configuration.globalGestures = configuration.globalGestures.filter(
      g => g.id !== gestureId
    );
  } else {
    if (configuration.siteSpecificGestures[site]) {
      configuration.siteSpecificGestures[site] = 
        configuration.siteSpecificGestures[site].filter(g => g.id !== gestureId);
      
      // Remove site if no gestures left
      if (configuration.siteSpecificGestures[site].length === 0) {
        delete configuration.siteSpecificGestures[site];
      }
    }
  }
  
  saveConfiguration();
  renderGestures();
  updatePresetStates();
};

/**
 * Format gesture pattern for display
 */
function formatPattern(gesture) {
  const parts = [];
  
  if (gesture.modifiers?.alt) parts.push('Alt');
  if (gesture.modifiers?.ctrl) parts.push('Ctrl');
  if (gesture.modifiers?.shift) parts.push('Shift');
  
  const directionMap = {
    'left': '← Left',
    'right': '→ Right',
    'up': '↑ Up',
    'down': '↓ Down'
  };
  
  const direction = gesture.parameters?.direction || 'unknown';
  parts.push(`Swipe ${directionMap[direction] || direction}`);
  
  return parts.join(' + ');
}

/**
 * Format action for display
 */
function formatAction(action) {
  const typeMap = {
    'navigate': 'Navigate',
    'scroll': 'Scroll',
    'tab': 'Tab',
    'script': 'Script',
    'media': 'Media'
  };
  
  const type = typeMap[action.type] || action.type;
  
  if (action.parameters) {
    const param = Object.values(action.parameters)[0];
    if (action.type === 'script' && param.length > 50) {
      return `${type}: ${param.substring(0, 50)}...`;
    }
    return `${type}: ${param}`;
  }
  
  return type;
}

/**
 * Show status message
 */
function showStatus(message, type) {
  const statusEl = document.getElementById('statusMessage');
  statusEl.textContent = message;
  statusEl.className = `status-message ${type} active`;
  
  setTimeout(() => {
    statusEl.classList.remove('active');
  }, 3000);
}
