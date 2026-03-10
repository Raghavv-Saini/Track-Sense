/**
 * @fileoverview Popup script - displays current site gestures
 */

// Get current tab and display gestures
chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
  const currentTab = tabs[0];
  
  if (!currentTab || !currentTab.url) {
    document.getElementById('currentSite').textContent = 'No active tab';
    return;
  }
  
  const url = new URL(currentTab.url);
  const domain = url.hostname;
  
  // Display current site
  document.getElementById('currentSite').textContent = `Site: ${domain}`;
  
  // Get gestures for this site
  const response = await chrome.runtime.sendMessage({
    type: 'GET_GESTURES_FOR_SITE',
    url: currentTab.url
  });
  
  const gestureList = document.getElementById('gestureList');
  
  if (response.gestures && response.gestures.length > 0) {
    gestureList.innerHTML = response.gestures.map(gesture => {
      const pattern = formatPattern(gesture);
      const action = formatAction(gesture.action);
      return `
        <div class="gesture-item">
          <div class="gesture-name">${gesture.name || 'Unnamed'}</div>
          <div class="gesture-pattern">${pattern}</div>
          <div class="gesture-action">${action}</div>
        </div>
      `;
    }).join('');
  } else {
    gestureList.innerHTML = '<div class="no-gestures">No gestures configured for this site</div>';
  }
});

// Open options page
document.getElementById('openOptions').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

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
    'media': 'Media',
    'clipboard': 'Clipboard'
  };
  
  const type = typeMap[action.type] || action.type;
  
  if (action.parameters) {
    const param = Object.values(action.parameters)[0];
    return `${type}: ${param}`;
  }
  
  return type;
}
