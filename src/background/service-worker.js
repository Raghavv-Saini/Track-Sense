/**
 * @fileoverview Service Worker - manages extension lifecycle and configuration
 * Handles communication between content scripts and manages Chrome storage
 */

import { ConfigurationManager } from './configuration-manager.js';

// Initialize configuration manager
const configManager = new ConfigurationManager();

// Load configuration on startup
configManager.loadConfiguration().then(() => {
  console.log('[ServiceWorker] Configuration loaded');
}).catch(error => {
  console.error('[ServiceWorker] Failed to load configuration:', error);
});

/**
 * Handle messages from content scripts
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[ServiceWorker] Received message:', message.type);

  switch (message.type) {
    case 'GET_CONFIG':
      handleGetConfig(message, sender, sendResponse);
      return true; // Keep channel open for async response

    case 'GET_GESTURES_FOR_SITE':
      handleGetGesturesForSite(message, sender, sendResponse);
      return true; // Keep channel open for async response

    case 'RELOAD_CONFIG':
      handleReloadConfig(message, sender, sendResponse);
      return true; // Keep channel open for async response

    case 'GESTURE_EXECUTED':
      handleGestureExecuted(message, sender, sendResponse);
      break;

    case 'LOG_DEBUG':
      handleLogDebug(message, sender, sendResponse);
      break;

    case 'TAB_ACTION':
      handleTabAction(message, sender, sendResponse);
      return true; // Keep channel open for async response

    default:
      sendResponse({ success: false, error: 'Unknown message type' });
  }
});

/**
 * Handle GET_CONFIG message
 * Returns gestures applicable to the requesting page
 */
async function handleGetConfig(message, sender, sendResponse) {
  try {
    const url = message.url || sender.tab?.url || '';
    const gestures = configManager.getGesturesForSite(url);
    const config = configManager.configuration || { settings: {} };

    sendResponse({
      success: true,
      gestures: gestures,
      settings: config.settings
    });
  } catch (error) {
    console.error('[ServiceWorker] GET_CONFIG error:', error);
    sendResponse({
      success: false,
      error: error.message,
      gestures: [],
      settings: {}
    });
  }
}

/**
 * Handle GET_GESTURES_FOR_SITE message (from popup)
 * Returns gestures for a specific URL
 */
async function handleGetGesturesForSite(message, sender, sendResponse) {
  try {
    const gestures = configManager.getGesturesForSite(message.url);
    sendResponse({
      success: true,
      gestures: gestures
    });
  } catch (error) {
    console.error('[ServiceWorker] GET_GESTURES_FOR_SITE error:', error);
    sendResponse({
      success: false,
      error: error.message,
      gestures: []
    });
  }
}

/**
 * Handle RELOAD_CONFIG message (from options page)
 * Reloads configuration and notifies all tabs
 */
async function handleReloadConfig(message, sender, sendResponse) {
  try {
    await configManager.loadConfiguration();
    console.log('[ServiceWorker] Configuration reloaded');
    
    // Notify all tabs
    await notifyConfigUpdate();
    
    sendResponse({ success: true });
  } catch (error) {
    console.error('[ServiceWorker] RELOAD_CONFIG error:', error);
    sendResponse({ success: false, error: error.message });
  }
}

/**
 * Handle GESTURE_EXECUTED message
 * Logs gesture execution for analytics/debugging
 */
function handleGestureExecuted(message, sender, sendResponse) {
  console.log('[ServiceWorker] Gesture executed:', {
    gestureId: message.gestureId,
    success: message.success,
    tab: sender.tab?.id
  });

  sendResponse({ success: true });
}

/**
 * Handle LOG_DEBUG message
 * Stores debug logs if debug mode is enabled
 */
function handleLogDebug(message, sender, sendResponse) {
  if (configManager.configuration?.settings?.debugMode) {
    console.log('[ServiceWorker] Debug:', message.data);
  }

  sendResponse({ success: true });
}

/**
 * Handle TAB_ACTION message
 * Performs tab management operations
 */
async function handleTabAction(message, sender, sendResponse) {
  try {
    const action = message.action;
    const currentTab = sender.tab;

    switch (action) {
      case 'new':
        await chrome.tabs.create({});
        sendResponse({ success: true, message: 'New tab created' });
        break;

      case 'close':
        if (currentTab) {
          await chrome.tabs.remove(currentTab.id);
          sendResponse({ success: true, message: 'Tab closed' });
        } else {
          sendResponse({ success: false, error: 'No current tab' });
        }
        break;

      case 'next':
        if (currentTab) {
          const tabs = await chrome.tabs.query({ windowId: currentTab.windowId });
          const currentIndex = tabs.findIndex(t => t.id === currentTab.id);
          const nextIndex = (currentIndex + 1) % tabs.length;
          await chrome.tabs.update(tabs[nextIndex].id, { active: true });
          sendResponse({ success: true, message: 'Switched to next tab' });
        } else {
          sendResponse({ success: false, error: 'No current tab' });
        }
        break;

      case 'prev':
        if (currentTab) {
          const tabs = await chrome.tabs.query({ windowId: currentTab.windowId });
          const currentIndex = tabs.findIndex(t => t.id === currentTab.id);
          const prevIndex = (currentIndex - 1 + tabs.length) % tabs.length;
          await chrome.tabs.update(tabs[prevIndex].id, { active: true });
          sendResponse({ success: true, message: 'Switched to previous tab' });
        } else {
          sendResponse({ success: false, error: 'No current tab' });
        }
        break;

      default:
        sendResponse({ success: false, error: 'Unknown tab action' });
    }
  } catch (error) {
    console.error('[ServiceWorker] TAB_ACTION error:', error);
    sendResponse({ success: false, error: error.message });
  }
}

/**
 * Handle extension installation
 */
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[ServiceWorker] Extension installed:', details.reason);

  if (details.reason === 'install') {
    // First time installation - create default configuration
    await configManager.loadConfiguration();
    console.log('[ServiceWorker] Default configuration created');
  } else if (details.reason === 'update') {
    // Extension updated - reload configuration
    await configManager.loadConfiguration();
    console.log('[ServiceWorker] Configuration reloaded after update');
  }
});

/**
 * Notify all tabs when configuration changes
 */
async function notifyConfigUpdate() {
  const tabs = await chrome.tabs.query({});
  
  for (const tab of tabs) {
    if (tab.id) {
      chrome.tabs.sendMessage(tab.id, {
        type: 'CONFIG_UPDATE',
        config: configManager.configuration
      }).catch(() => {
        // Ignore errors for tabs that don't have content script
      });
    }
  }
}

// Export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    configManager,
    handleGetConfig,
    handleGestureExecuted,
    handleTabAction
  };
}
