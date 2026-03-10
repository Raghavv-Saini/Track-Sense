/**
 * @fileoverview Event Interceptor - captures pointer events and manages event propagation
 * Implements the gesture flow decision logic:
 * 1. Detect gesture through pointer event analysis
 * 2. Check if gesture (including modifier state) matches any configured Custom_Gesture
 * 3. If mapped: call preventDefault() and execute custom action
 * 4. If not mapped: do nothing (allow normal browser/site behavior)
 */

import { createDefaultModifierState } from '../shared/utils.js';
import { TIMING } from '../shared/constants.js';

/**
 * EventInterceptor class - captures pointer events and forwards them to gesture recognizer
 * Manages event propagation based on gesture mapping status
 */
export class EventInterceptor {
  /**
   * @param {Object} options - Configuration options
   * @param {Function} options.onPointerEvent - Callback for pointer events
   * @param {Function} options.shouldPreventDefault - Callback to check if gesture is mapped
   */
  constructor(options = {}) {
    this.onPointerEvent = options.onPointerEvent || (() => {});
    this.shouldPreventDefault = options.shouldPreventDefault || (() => false);
    
    // Track modifier key state
    this.modifierState = createDefaultModifierState();
    
    // Track active pointers for gesture detection
    this.activePointers = new Map();
    
    // Bound event handlers for cleanup
    this.boundHandlers = {
      pointerdown: this.handlePointerDown.bind(this),
      pointermove: this.handlePointerMove.bind(this),
      pointerup: this.handlePointerUp.bind(this),
      pointercancel: this.handlePointerCancel.bind(this),
      keydown: this.handleKeyDown.bind(this),
      keyup: this.handleKeyUp.bind(this)
    };
    
    // Track if we're currently capturing
    this.isCapturing = false;
    
    // Timer for preventDefault delay
    this.preventDefaultTimer = null;
    this.pendingPreventDefault = null;
  }

  /**
   * Initialize event listeners on the page
   * Attaches listeners to document for pointer and keyboard events
   */
  initialize() {
    if (this.isCapturing) {
      console.log('[EventInterceptor] Already capturing, skipping initialization');
      return; // Already initialized
    }
    
    console.log('[EventInterceptor] Initializing event listeners...');
    console.log('[EventInterceptor] Document:', document);
    console.log('[EventInterceptor] Bound handlers:', this.boundHandlers);
    
    // Attach pointer event listeners with { passive: false } to allow preventDefault
    document.addEventListener('pointerdown', this.boundHandlers.pointerdown, { 
      passive: false, 
      capture: true 
    });
    console.log('[EventInterceptor] Added pointerdown listener');
    
    document.addEventListener('pointermove', this.boundHandlers.pointermove, { 
      passive: false, 
      capture: true 
    });
    console.log('[EventInterceptor] Added pointermove listener');
    
    document.addEventListener('pointerup', this.boundHandlers.pointerup, { 
      passive: false, 
      capture: true 
    });
    console.log('[EventInterceptor] Added pointerup listener');
    
    document.addEventListener('pointercancel', this.boundHandlers.pointercancel, { 
      passive: false, 
      capture: true 
    });
    console.log('[EventInterceptor] Added pointercancel listener');
    
    // Track modifier keys
    document.addEventListener('keydown', this.boundHandlers.keydown, { 
      passive: true, 
      capture: true 
    });
    console.log('[EventInterceptor] Added keydown listener');
    
    document.addEventListener('keyup', this.boundHandlers.keyup, { 
      passive: true, 
      capture: true 
    });
    console.log('[EventInterceptor] Added keyup listener');
    
    this.isCapturing = true;
    console.log('[EventInterceptor] Event listeners initialized successfully');
  }

  /**
   * Start capturing pointer events
   * Alias for initialize() for consistency with design interface
   */
  startCapture() {
    this.initialize();
  }

  /**
   * Stop capturing and clean up event listeners
   */
  stopCapture() {
    if (!this.isCapturing) {
      return;
    }
    
    // Remove all event listeners
    document.removeEventListener('pointerdown', this.boundHandlers.pointerdown, { capture: true });
    document.removeEventListener('pointermove', this.boundHandlers.pointermove, { capture: true });
    document.removeEventListener('pointerup', this.boundHandlers.pointerup, { capture: true });
    document.removeEventListener('pointercancel', this.boundHandlers.pointercancel, { capture: true });
    document.removeEventListener('keydown', this.boundHandlers.keydown, { capture: true });
    document.removeEventListener('keyup', this.boundHandlers.keyup, { capture: true });
    
    // Clear any pending timers
    if (this.preventDefaultTimer) {
      clearTimeout(this.preventDefaultTimer);
      this.preventDefaultTimer = null;
    }
    
    // Clear state
    this.activePointers.clear();
    this.isCapturing = false;
  }

  /**
   * Get current modifier key state
   * @returns {ModifierState} Current state of modifier keys
   */
  getModifierState() {
    return { ...this.modifierState };
  }

  /**
   * Handle pointerdown event
   * @param {PointerEvent} event - Browser pointer event
   */
  handlePointerDown(event) {
    console.log('[EventInterceptor] pointerdown:', event.clientX, event.clientY, 'modifiers:', {
      alt: event.altKey,
      ctrl: event.ctrlKey,
      shift: event.shiftKey
    });
    
    // Update modifier state from event
    this.updateModifierStateFromEvent(event);
    
    // Track this pointer
    this.activePointers.set(event.pointerId, {
      startTime: event.timeStamp,
      startX: event.clientX,
      startY: event.clientY
    });
    
    // Create normalized event data
    const eventData = this.normalizePointerEvent(event, 'down');
    
    // Forward to gesture recognizer
    this.onPointerEvent(eventData);
    
    // Implement gesture flow decision logic:
    // Check if this could be the start of a mapped gesture
    // We delay preventDefault to allow OS gestures (Requirement 4.3, 4.5)
    this.schedulePreventDefaultCheck(event, eventData);
  }

  /**
   * Handle pointermove event
   * @param {PointerEvent} event - Browser pointer event
   */
  handlePointerMove(event) {
    // Update modifier state
    this.updateModifierStateFromEvent(event);
    
    // Only process if we're tracking this pointer
    if (!this.activePointers.has(event.pointerId)) {
      return;
    }
    
    // Create normalized event data
    const eventData = this.normalizePointerEvent(event, 'move');
    
    // Forward to gesture recognizer
    this.onPointerEvent(eventData);
    
    // Check if we should prevent default for ongoing gesture
    this.schedulePreventDefaultCheck(event, eventData);
  }

  /**
   * Handle pointerup event
   * @param {PointerEvent} event - Browser pointer event
   */
  handlePointerUp(event) {
    // Update modifier state
    this.updateModifierStateFromEvent(event);
    
    // Create normalized event data
    const eventData = this.normalizePointerEvent(event, 'up');
    
    // Forward to gesture recognizer
    this.onPointerEvent(eventData);
    
    // Check if we should prevent default for completed gesture
    this.schedulePreventDefaultCheck(event, eventData);
    
    // Remove from tracking
    this.activePointers.delete(event.pointerId);
  }

  /**
   * Handle pointercancel event
   * @param {PointerEvent} event - Browser pointer event
   */
  handlePointerCancel(event) {
    // Update modifier state
    this.updateModifierStateFromEvent(event);
    
    // Create normalized event data
    const eventData = this.normalizePointerEvent(event, 'cancel');
    
    // Forward to gesture recognizer
    this.onPointerEvent(eventData);
    
    // Remove from tracking
    this.activePointers.delete(event.pointerId);
    
    // Cancel any pending preventDefault
    if (this.preventDefaultTimer) {
      clearTimeout(this.preventDefaultTimer);
      this.preventDefaultTimer = null;
      this.pendingPreventDefault = null;
    }
  }

  /**
   * Handle keydown event to track modifier keys
   * @param {KeyboardEvent} event - Browser keyboard event
   */
  handleKeyDown(event) {
    this.updateModifierStateFromKeyEvent(event);
  }

  /**
   * Handle keyup event to track modifier keys
   * @param {KeyboardEvent} event - Browser keyboard event
   */
  handleKeyUp(event) {
    this.updateModifierStateFromKeyEvent(event);
  }

  /**
   * Update modifier state from pointer event
   * @param {PointerEvent} event - Browser pointer event
   */
  updateModifierStateFromEvent(event) {
    this.modifierState.alt = event.altKey;
    this.modifierState.ctrl = event.ctrlKey;
    this.modifierState.shift = event.shiftKey;
    this.modifierState.meta = event.metaKey;
  }

  /**
   * Update modifier state from keyboard event
   * @param {KeyboardEvent} event - Browser keyboard event
   */
  updateModifierStateFromKeyEvent(event) {
    this.modifierState.alt = event.altKey;
    this.modifierState.ctrl = event.ctrlKey;
    this.modifierState.shift = event.shiftKey;
    this.modifierState.meta = event.metaKey;
  }

  /**
   * Normalize browser pointer event to internal format
   * @param {PointerEvent} event - Browser pointer event
   * @param {'down'|'move'|'up'|'cancel'} type - Event type
   * @returns {PointerEventData} Normalized event data
   */
  normalizePointerEvent(event, type) {
    return {
      type,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      timestamp: event.timeStamp,
      pressure: event.pressure,
      modifiers: this.getModifierState()
    };
  }

  /**
   * Schedule a check to see if we should call preventDefault
   * Implements 50ms delay to allow OS gestures to take precedence (Requirement 4.3)
   * Only calls preventDefault if gesture is mapped (Requirements 2.3, 2.4, 4.5)
   * 
   * @param {PointerEvent} event - Browser pointer event
   * @param {PointerEventData} eventData - Normalized event data
   */
  schedulePreventDefaultCheck(event, eventData) {
    // Clear any existing timer
    if (this.preventDefaultTimer) {
      clearTimeout(this.preventDefaultTimer);
    }
    
    // Store the event for later preventDefault call
    this.pendingPreventDefault = event;
    
    // Schedule check after OS_GESTURE_DELAY_MS (50ms)
    this.preventDefaultTimer = setTimeout(() => {
      // Check if this gesture is mapped to a custom action
      const isMapped = this.shouldPreventDefault(eventData);
      
      if (isMapped && this.pendingPreventDefault) {
        // Gesture is mapped - prevent default behavior and execute custom action
        // This implements Requirements 2.3, 4.5
        try {
          this.pendingPreventDefault.preventDefault();
        } catch (e) {
          // Event may no longer be preventable, ignore
        }
      }
      // If not mapped, do nothing - allow normal browser/site behavior (Requirements 2.4, 2.5)
      
      this.preventDefaultTimer = null;
      this.pendingPreventDefault = null;
    }, TIMING.OS_GESTURE_DELAY_MS);
  }
}
