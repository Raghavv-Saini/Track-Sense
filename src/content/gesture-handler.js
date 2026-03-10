/**
 * @fileoverview Gesture Handler - executes actions when gestures are recognized
 * Implements pluggable action system with error handling and logging
 */

import { ACTION_TYPES, TIMING } from '../shared/constants.js';

/**
 * GestureHandler class - executes actions when gestures are recognized
 */
export class GestureHandler {
  constructor() {
    // Map of action type to handler function
    this.actionHandlers = new Map();
    
    // Register built-in action handlers
    this.registerBuiltInActions();
  }

  /**
   * Execute the action mapped to a gesture
   * @param {GesturePattern} gesture - Recognized gesture with action
   * @param {ExecutionContext} context - Execution context
   * @returns {Promise<ActionResult>} Action execution result
   */
  async executeAction(gesture, context) {
    const startTime = performance.now();
    
    try {
      // Validate gesture has an action
      if (!gesture || !gesture.action || !gesture.action.type) {
        return {
          success: false,
          error: 'Invalid gesture: missing action'
        };
      }

      const actionType = gesture.action.type;
      const actionParams = gesture.action.parameters || {};

      // Get handler for this action type
      const handler = this.actionHandlers.get(actionType);
      
      if (!handler) {
        const error = `No handler registered for action type: ${actionType}`;
        this.logError(error, { gestureId: gesture.id, actionType });
        return {
          success: false,
          error
        };
      }

      // Execute the action
      const result = await handler(actionParams, context);
      
      // Check execution time (should be < 50ms per Requirement 5.1)
      const executionTime = performance.now() - startTime;
      if (executionTime > TIMING.ACTION_EXECUTION_TIMEOUT_MS) {
        console.warn(`Action execution took ${executionTime}ms (target: ${TIMING.ACTION_EXECUTION_TIMEOUT_MS}ms)`);
      }

      return result;
    } catch (error) {
      const errorMessage = `Action execution failed: ${error.message}`;
      this.logError(errorMessage, {
        gestureId: gesture?.id,
        actionType: gesture?.action?.type,
        error: error.message,
        stack: error.stack
      });
      
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Register a new action type handler
   * @param {string} actionType - Action type identifier
   * @param {ActionHandler} handler - Handler function
   */
  registerAction(actionType, handler) {
    if (!actionType || typeof actionType !== 'string') {
      throw new Error('Invalid action type');
    }
    
    if (typeof handler !== 'function') {
      throw new Error('Handler must be a function');
    }
    
    this.actionHandlers.set(actionType, handler);
  }

  /**
   * Register all built-in action handlers
   * Actual implementations will be added in task 9
   */
  registerBuiltInActions() {
    // Placeholder handlers - will be implemented in task 9
    this.registerAction(ACTION_TYPES.NAVIGATE, this.handleNavigate.bind(this));
    this.registerAction(ACTION_TYPES.SCROLL, this.handleScroll.bind(this));
    this.registerAction(ACTION_TYPES.TAB, this.handleTab.bind(this));
    this.registerAction(ACTION_TYPES.SCRIPT, this.handleScript.bind(this));
    this.registerAction(ACTION_TYPES.CLIPBOARD, this.handleClipboard.bind(this));
    this.registerAction(ACTION_TYPES.MEDIA, this.handleMedia.bind(this));
  }

  /**
   * Handle navigate action
   * Supports back, forward, and URL navigation
   * @param {Object} params - Action parameters
   * @param {ExecutionContext} context - Execution context
   * @returns {Promise<ActionResult>}
   */
  async handleNavigate(params, context) {
    try {
      const { direction, url } = params;

      if (direction === 'back') {
        window.history.back();
        return { success: true, message: 'Navigated back' };
      } else if (direction === 'forward') {
        window.history.forward();
        return { success: true, message: 'Navigated forward' };
      } else if (direction === 'url' && url) {
        window.location.href = url;
        return { success: true, message: `Navigating to ${url}` };
      } else {
        return { success: false, error: 'Invalid navigation parameters' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle scroll action
   * Supports up, down, left, right, top, bottom scrolling
   * @param {Object} params - Action parameters
   * @param {ExecutionContext} context - Execution context
   * @returns {Promise<ActionResult>}
   */
  async handleScroll(params, context) {
    try {
      const { direction, distance = 100 } = params;

      switch (direction) {
        case 'up':
          window.scrollBy(0, -distance);
          break;
        case 'down':
          window.scrollBy(0, distance);
          break;
        case 'left':
          window.scrollBy(-distance, 0);
          break;
        case 'right':
          window.scrollBy(distance, 0);
          break;
        case 'top':
          window.scrollTo(0, 0);
          break;
        case 'bottom':
          window.scrollTo(0, document.body.scrollHeight);
          break;
        default:
          return { success: false, error: 'Invalid scroll direction' };
      }

      return { success: true, message: `Scrolled ${direction}` };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle tab management action
   * Supports new tab, close tab, next/prev tab via messages to service worker
   * @param {Object} params - Action parameters
   * @param {ExecutionContext} context - Execution context
   * @returns {Promise<ActionResult>}
   */
  async handleTab(params, context) {
    try {
      const { action } = params;

      // Send message to service worker to handle tab operations
      const response = await chrome.runtime.sendMessage({
        type: 'TAB_ACTION',
        action: action
      });

      if (response && response.success) {
        return { success: true, message: `Tab action: ${action}` };
      } else {
        return { success: false, error: response?.error || 'Tab action failed' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle custom script action
   * Executes user-provided JavaScript in page context with sanitization
   * @param {Object} params - Action parameters
   * @param {ExecutionContext} context - Execution context
   * @returns {Promise<ActionResult>}
   */
  async handleScript(params, context) {
    try {
      const { code } = params;

      if (!code || typeof code !== 'string') {
        return { success: false, error: 'Invalid script code' };
      }

      // Basic sanitization - prevent dangerous patterns
      const sanitizedCode = this.sanitizeScript(code);

      // Execute in page context
      const result = eval(sanitizedCode);

      return { success: true, message: 'Script executed', result };
    } catch (error) {
      return { success: false, error: `Script execution failed: ${error.message}` };
    }
  }

  /**
   * Handle clipboard action
   * @param {Object} params - Action parameters
   * @param {ExecutionContext} context - Execution context
   * @returns {Promise<ActionResult>}
   */
  async handleClipboard(params, context) {
    try {
      const { action, selector } = params;

      if (action === 'copy') {
        let text = '';
        if (selector) {
          const element = document.querySelector(selector);
          text = element ? element.textContent : '';
        } else {
          text = window.getSelection().toString();
        }

        await navigator.clipboard.writeText(text);
        return { success: true, message: 'Copied to clipboard' };
      } else if (action === 'paste') {
        const text = await navigator.clipboard.readText();
        return { success: true, message: 'Read from clipboard', result: text };
      } else {
        return { success: false, error: 'Invalid clipboard action' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Handle media control action
   * Supports play/pause, seek, volume for video/audio elements
   * @param {Object} params - Action parameters
   * @param {ExecutionContext} context - Execution context
   * @returns {Promise<ActionResult>}
   */
  async handleMedia(params, context) {
    try {
      const { action, value } = params;

      // Find video or audio element
      const media = document.querySelector('video, audio');
      
      if (!media) {
        return { success: false, error: 'No media element found' };
      }

      switch (action) {
        case 'play':
          await media.play();
          return { success: true, message: 'Media playing' };
        
        case 'pause':
          media.pause();
          return { success: true, message: 'Media paused' };
        
        case 'play-pause':
          if (media.paused) {
            await media.play();
            return { success: true, message: 'Media playing' };
          } else {
            media.pause();
            return { success: true, message: 'Media paused' };
          }
        
        case 'seek':
          if (typeof value === 'number') {
            media.currentTime = Math.max(0, Math.min(media.duration, media.currentTime + value));
            return { success: true, message: `Seeked ${value}s` };
          }
          return { success: false, error: 'Invalid seek value' };
        
        case 'volume':
          if (typeof value === 'number') {
            media.volume = Math.max(0, Math.min(1, media.volume + value));
            return { success: true, message: `Volume: ${Math.round(media.volume * 100)}%` };
          }
          return { success: false, error: 'Invalid volume value' };
        
        default:
          return { success: false, error: 'Invalid media action' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Sanitize script code to prevent dangerous operations
   * @param {string} code - Script code to sanitize
   * @returns {string} Sanitized code
   */
  sanitizeScript(code) {
    // Remove dangerous patterns
    const dangerous = [
      /eval\s*\(/gi,
      /Function\s*\(/gi,
      /setTimeout\s*\(/gi,
      /setInterval\s*\(/gi
    ];

    let sanitized = code;
    for (const pattern of dangerous) {
      if (pattern.test(sanitized)) {
        throw new Error('Script contains dangerous patterns');
      }
    }

    return sanitized;
  }

  /**
   * Log error with context
   * @param {string} message - Error message
   * @param {Object} context - Error context
   */
  logError(message, context = {}) {
    console.error('[GestureHandler]', message, context);
  }
}
