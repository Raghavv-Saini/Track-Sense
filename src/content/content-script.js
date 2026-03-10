/**
 * @fileoverview Main content script - coordinates gesture recognition and action execution
 * Implements the complete gesture flow:
 * 1. User performs gesture
 * 2. Extension detects gesture through Gesture_Recognizer
 * 3. Extension checks if gesture (including modifier state) is mapped
 * 4. If mapped → execute custom action and prevent default behavior
 * 5. If not mapped → allow normal browser/site behavior (no interference)
 */

import { EventInterceptor } from './event-interceptor.js';
import { GestureRecognizer } from './gesture-recognizer.js';
import { GestureHandler } from './gesture-handler.js';
import { VisualFeedback } from './visual-feedback.js';

/**
 * Main application class that coordinates all components
 */
class GestureExtension {
  constructor() {
    this.eventInterceptor = null;
    this.gestureRecognizer = null;
    this.gestureHandler = null;
    this.visualFeedback = null;
    this.configuration = null;
    this.isEnabled = true;
    this.showVisualFeedback = true;
  }

  /**
   * Initialize the extension
   */
  async initialize() {
    console.log('[GestureExtension] Initializing...');

    try {
      // Create component instances
      this.gestureRecognizer = new GestureRecognizer();
      this.gestureHandler = new GestureHandler();
      this.visualFeedback = new VisualFeedback();

      // Load configuration from background
      await this.loadConfiguration();

      // Create event interceptor with callbacks
      this.eventInterceptor = new EventInterceptor({
        onPointerEvent: this.handlePointerEvent.bind(this),
        shouldPreventDefault: this.shouldPreventDefault.bind(this)
      });

      // Start capturing events
      if (this.isEnabled) {
        this.eventInterceptor.initialize();
      }

      // Listen for configuration updates
      this.setupMessageListeners();

      console.log('[GestureExtension] Initialized successfully');
    } catch (error) {
      console.error('[GestureExtension] Initialization failed:', error);
    }
  }

  /**
   * Load configuration from background service worker
   */
  async loadConfiguration() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_CONFIG',
        url: window.location.href
      });

      if (response && response.gestures) {
        this.configuration = response;
        this.isEnabled = response.settings?.enabled !== false;
        
        // Load gesture patterns into recognizer
        this.gestureRecognizer.loadPatterns(response.gestures);
        
        console.log('[GestureExtension] Loaded configuration:', {
          gestureCount: response.gestures.length,
          enabled: this.isEnabled
        });
      }
    } catch (error) {
      console.error('[GestureExtension] Failed to load configuration:', error);
      // Use empty configuration as fallback
      this.configuration = { gestures: [], settings: { enabled: true } };
      this.gestureRecognizer.loadPatterns([]);
    }
  }

  /**
   * Handle pointer events from EventInterceptor
   * @param {PointerEventData} event - Normalized pointer event
   */
  handlePointerEvent(event) {
    if (!this.isEnabled) {
      return;
    }

    // Show visual feedback
    if (this.showVisualFeedback) {
      if (event.type === 'pointerdown') {
        this.visualFeedback.showStart(event.x, event.y);
      } else if (event.type === 'pointermove') {
        this.visualFeedback.updateTrail(event.x, event.y);
      } else if (event.type === 'pointerup' || event.type === 'pointercancel') {
        // Will show completion in executeGestureAction or clear if no match
        setTimeout(() => {
          if (this.visualFeedback) {
            this.visualFeedback.clear();
          }
        }, 300);
      }
    }

    // Forward to gesture recognizer
    const result = this.gestureRecognizer.processEvent(event);

    // If gesture is matched, execute the action
    if (result.status === 'matched' && result.matchedGesture) {
      if (this.showVisualFeedback) {
        this.visualFeedback.showComplete(true);
      }
      this.executeGestureAction(result.matchedGesture, event);
    }
  }

  /**
   * Check if default behavior should be prevented for this event
   * This is called by EventInterceptor to implement the gesture flow
   * @param {PointerEventData} event - Normalized pointer event
   * @returns {boolean} True if gesture is mapped and should prevent default
   */
  shouldPreventDefault(event) {
    if (!this.isEnabled || !this.configuration) {
      return false;
    }

    // Check if any gesture pattern matches this event
    // This is a simplified check - the full recognition happens in handlePointerEvent
    const gestures = this.configuration.gestures || [];
    
    for (const gesture of gestures) {
      // Check if modifiers match
      if (gesture.modifiers) {
        const modifiersMatch = 
          gesture.modifiers.alt === event.modifiers.alt &&
          gesture.modifiers.ctrl === event.modifiers.ctrl &&
          gesture.modifiers.shift === event.modifiers.shift &&
          gesture.modifiers.meta === event.modifiers.meta;
        
        if (modifiersMatch) {
          // Gesture might match - prevent default
          return true;
        }
      }
    }

    // No matching gesture - allow default behavior
    return false;
  }

  /**
   * Execute action for a recognized gesture
   * @param {GesturePattern} gesture - Recognized gesture
   * @param {PointerEventData} event - Pointer event data
   */
  async executeGestureAction(gesture, event) {
    console.log('[GestureExtension] Executing gesture:', gesture.id);

    const context = {
      targetElement: document.elementFromPoint(event.x, event.y),
      pageUrl: window.location.href,
      gestureData: {
        status: 'matched',
        confidence: 0.9
      }
    };

    try {
      const result = await this.gestureHandler.executeAction(gesture, context);
      
      if (result.success) {
        console.log('[GestureExtension] Action executed successfully:', result.message);
        
        // Notify background of successful execution
        chrome.runtime.sendMessage({
          type: 'GESTURE_EXECUTED',
          gestureId: gesture.id,
          success: true
        }).catch(() => {
          // Ignore errors if background is not available
        });
      } else {
        console.error('[GestureExtension] Action failed:', result.error);
      }
    } catch (error) {
      console.error('[GestureExtension] Action execution error:', error);
    }
  }

  /**
   * Setup message listeners for communication with background
   */
  setupMessageListeners() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      switch (message.type) {
        case 'CONFIG_UPDATE':
          this.handleConfigUpdate(message.config);
          sendResponse({ success: true });
          break;
        
        case 'RELOAD_CONFIG':
          this.loadConfiguration().then(() => {
            sendResponse({ success: true });
          });
          return true; // Keep channel open for async response
        
        case 'TOGGLE_ENABLED':
          this.handleToggleEnabled(message.enabled);
          sendResponse({ success: true });
          break;
        
        default:
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    });
  }

  /**
   * Handle configuration update from background
   * @param {Configuration} config - New configuration
   */
  handleConfigUpdate(config) {
    console.log('[GestureExtension] Configuration updated');
    this.configuration = config;
    this.isEnabled = config.settings?.enabled !== false;
    
    // Reload patterns
    if (config.gestures) {
      this.gestureRecognizer.loadPatterns(config.gestures);
    }
  }

  /**
   * Handle enable/disable toggle
   * @param {boolean} enabled - Whether extension should be enabled
   */
  handleToggleEnabled(enabled) {
    console.log('[GestureExtension] Toggled:', enabled);
    this.isEnabled = enabled;
    
    if (enabled && this.eventInterceptor && !this.eventInterceptor.isCapturing) {
      this.eventInterceptor.initialize();
    } else if (!enabled && this.eventInterceptor && this.eventInterceptor.isCapturing) {
      this.eventInterceptor.stopCapture();
    }
  }
}

// Initialize the extension when DOM is ready
console.log('[GestureExtension] Script loaded, waiting for DOM...');
console.log('[GestureExtension] Document state:', document.readyState);
console.log('[GestureExtension] Location:', window.location.href);

// Add a visible indicator that the extension loaded
try {
  const indicator = document.createElement('div');
  indicator.id = 'gesture-extension-loaded';
  indicator.style.cssText = `
    position: fixed;
    top: 10px;
    right: 10px;
    background: #4285f4;
    color: white;
    padding: 10px;
    border-radius: 4px;
    z-index: 999999;
    font-family: Arial;
    font-size: 12px;
  `;
  indicator.textContent = '✓ Gesture Extension Loaded';
  
  if (document.body) {
    document.body.appendChild(indicator);
    setTimeout(() => indicator.remove(), 3000);
  } else {
    window.addEventListener('load', () => {
      document.body.appendChild(indicator);
      setTimeout(() => indicator.remove(), 3000);
    });
  }
} catch (e) {
  console.error('[GestureExtension] Failed to add indicator:', e);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    console.log('[GestureExtension] DOM loaded, initializing...');
    const extension = new GestureExtension();
    extension.initialize();
  });
} else {
  console.log('[GestureExtension] DOM already loaded, initializing immediately...');
  const extension = new GestureExtension();
  extension.initialize();
}
