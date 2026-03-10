/**
 * @fileoverview Gesture Recognizer - analyzes pointer event sequences and identifies matching gesture patterns
 * Implements core gesture recognition with multi-touch support, velocity/direction/distance tracking
 */

import { calculateDistance, determineSwipeDirection } from '../shared/utils.js';
import { MAX_TOUCH_POINTS, RECOGNITION_STATUS } from '../shared/constants.js';

/**
 * GestureRecognizer class - processes pointer events and recognizes gesture patterns
 */
export class GestureRecognizer {
  constructor() {
    // Map of active pointers being tracked (pointerId -> PointerTrack)
    this.activePointers = new Map();
    
    // Current recognition state
    this.recognitionState = {
      status: RECOGNITION_STATUS.IDLE,
      candidateGestures: [],
      confidenceScores: new Map(),
      startTime: 0
    };
    
    // Loaded gesture patterns to match against
    this.patterns = [];
  }

  /**
   * Process a pointer event and update recognition state
   * @param {PointerEventData} event - Normalized pointer event data
   * @returns {RecognitionResult} Current recognition result
   */
  processEvent(event) {
    switch (event.type) {
      case 'down':
        return this.handlePointerDown(event);
      case 'move':
        return this.handlePointerMove(event);
      case 'up':
        return this.handlePointerUp(event);
      case 'cancel':
        return this.handlePointerCancel(event);
      default:
        return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
    }
  }

  /**
   * Reset recognition state
   * Clears all active pointers and recognition data
   */
  reset() {
    this.activePointers.clear();
    this.recognitionState = {
      status: RECOGNITION_STATUS.IDLE,
      candidateGestures: [],
      confidenceScores: new Map(),
      startTime: 0
    };
  }

  /**
   * Load gesture patterns from configuration
   * @param {GesturePattern[]} patterns - Array of gesture patterns to recognize
   */
  loadPatterns(patterns) {
    this.patterns = patterns || [];
  }

  /**
   * Handle pointerdown event
   * @param {PointerEventData} event - Pointer event data
   * @returns {RecognitionResult} Recognition result
   */
  handlePointerDown(event) {
    // Check if we're exceeding max touch points
    if (this.activePointers.size >= MAX_TOUCH_POINTS) {
      return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
    }

    // Create new pointer track
    const track = {
      pointerId: event.pointerId,
      startTime: event.timestamp,
      startX: event.x,
      startY: event.y,
      currentX: event.x,
      currentY: event.y,
      path: [{ x: event.x, y: event.y, timestamp: event.timestamp }],
      velocity: { x: 0, y: 0 }
    };

    this.activePointers.set(event.pointerId, track);

    // Update recognition state
    if (this.recognitionState.status === RECOGNITION_STATUS.IDLE) {
      this.recognitionState.status = RECOGNITION_STATUS.IN_PROGRESS;
      this.recognitionState.startTime = event.timestamp;
    }

    return this.createResult(RECOGNITION_STATUS.IN_PROGRESS, null, 0);
  }

  /**
   * Handle pointermove event
   * @param {PointerEventData} event - Pointer event data
   * @returns {RecognitionResult} Recognition result
   */
  handlePointerMove(event) {
    const track = this.activePointers.get(event.pointerId);
    if (!track) {
      return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
    }

    // Calculate velocity from last position
    const lastPoint = track.path[track.path.length - 1];
    const timeDelta = event.timestamp - lastPoint.timestamp;
    
    if (timeDelta > 0) {
      const dx = event.x - lastPoint.x;
      const dy = event.y - lastPoint.y;
      track.velocity.x = dx / timeDelta;
      track.velocity.y = dy / timeDelta;
    }

    // Update current position and path
    track.currentX = event.x;
    track.currentY = event.y;
    track.path.push({ x: event.x, y: event.y, timestamp: event.timestamp });

    return this.createResult(RECOGNITION_STATUS.IN_PROGRESS, null, 0);
  }

  /**
   * Handle pointerup event
   * @param {PointerEventData} event - Pointer event data
   * @returns {RecognitionResult} Recognition result
   */
  handlePointerUp(event) {
    const track = this.activePointers.get(event.pointerId);
    if (track) {
      // Update final position
      track.currentX = event.x;
      track.currentY = event.y;
      track.path.push({ x: event.x, y: event.y, timestamp: event.timestamp });
    }

    // Store track data before removing (needed for pattern matching)
    const completedTrack = track ? { ...track } : null;

    // Remove pointer from active tracking
    this.activePointers.delete(event.pointerId);

    // If all pointers are up, attempt to match gesture
    if (this.activePointers.size === 0 && completedTrack) {
      // Gesture is complete, try to match patterns
      const result = this.matchPatterns(completedTrack, event);
      this.reset();
      return result;
    }

    return this.createResult(RECOGNITION_STATUS.IN_PROGRESS, null, 0);
  }

  /**
   * Handle pointercancel event
   * @param {PointerEventData} event - Pointer event data
   * @returns {RecognitionResult} Recognition result
   */
  handlePointerCancel(event) {
    this.activePointers.delete(event.pointerId);

    // If all pointers are cancelled/gone, reset
    if (this.activePointers.size === 0) {
      this.reset();
    }

    return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
  }

  /**
   * Calculate velocity for a pointer
   * @param {number} pointerId - Pointer ID
   * @returns {{x: number, y: number}} Velocity vector
   */
  calculateVelocity(pointerId) {
    const track = this.activePointers.get(pointerId);
    if (!track) {
      return { x: 0, y: 0 };
    }
    return { ...track.velocity };
  }

  /**
   * Calculate direction for a pointer
   * @param {number} pointerId - Pointer ID
   * @returns {'left'|'right'|'up'|'down'|null} Direction or null
   */
  calculateDirection(pointerId) {
    const track = this.activePointers.get(pointerId);
    if (!track) {
      return null;
    }

    const dx = track.currentX - track.startX;
    const dy = track.currentY - track.startY;
    return determineSwipeDirection(dx, dy);
  }

  /**
   * Calculate distance traveled by a pointer
   * @param {number} pointerId - Pointer ID
   * @returns {number} Distance in pixels
   */
  calculateDistance(pointerId) {
    const track = this.activePointers.get(pointerId);
    if (!track) {
      return 0;
    }

    return calculateDistance(track.startX, track.startY, track.currentX, track.currentY);
  }

  /**
   * Get the number of currently active pointers
   * @returns {number} Number of active touch points
   */
  getActivePointerCount() {
    return this.activePointers.size;
  }

  /**
   * Create a recognition result object
   * @param {string} status - Recognition status
   * @param {GesturePattern|null} matchedGesture - Matched gesture pattern
   * @param {number} confidence - Confidence score (0.0 to 1.0)
   * @returns {RecognitionResult} Recognition result
   */
  createResult(status, matchedGesture, confidence) {
    return {
      status,
      matchedGesture: matchedGesture || undefined,
      confidence
    };
  }

  /**
   * Match completed gesture against loaded patterns
   * @param {PointerTrack} track - Completed pointer track
   * @param {PointerEventData} event - Final pointer event with modifiers
   * @returns {RecognitionResult} Recognition result
   */
  matchPatterns(track, event) {
    // Try to match swipe patterns
    for (const pattern of this.patterns) {
      if (pattern.type === 'swipe') {
        const result = this.matchSwipePattern(track, pattern, event);
        if (result.status === RECOGNITION_STATUS.MATCHED) {
          return result;
        }
      }
      // Other pattern types (tap, pinch, rotate, custom) will be added in later tasks
    }

    return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
  }

  /**
   * Match a swipe pattern
   * @param {PointerTrack} track - Completed pointer track
   * @param {GesturePattern} pattern - Swipe pattern to match
   * @param {PointerEventData} event - Final pointer event with modifiers
   * @returns {RecognitionResult} Recognition result
   */
  matchSwipePattern(track, pattern, event) {
    // Get pattern parameters with defaults
    const minDistance = pattern.parameters?.minDistance ?? 50; // GESTURE_DEFAULTS.SWIPE_MIN_DISTANCE
    const maxDuration = pattern.parameters?.maxDuration ?? 500; // GESTURE_DEFAULTS.SWIPE_MAX_DURATION
    const expectedDirection = pattern.parameters?.direction;

    // Calculate gesture metrics
    const dx = track.currentX - track.startX;
    const dy = track.currentY - track.startY;
    const distance = calculateDistance(track.startX, track.startY, track.currentX, track.currentY);
    const duration = event.timestamp - track.startTime;
    const direction = determineSwipeDirection(dx, dy);

    // Check minimum distance threshold
    if (distance < minDistance) {
      return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
    }

    // Check maximum duration
    if (duration > maxDuration) {
      return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
    }

    // Check direction matches (if specified in pattern)
    if (expectedDirection && direction !== expectedDirection) {
      return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
    }

    // Check if direction could be determined
    if (!direction) {
      return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
    }

    // Check modifier keys match (if specified in pattern)
    if (pattern.modifiers) {
      const modifiersMatch = this.checkModifiersMatch(pattern.modifiers, event.modifiers);
      if (!modifiersMatch) {
        return this.createResult(RECOGNITION_STATUS.NO_MATCH, null, 0);
      }
    }

    // Calculate confidence based on how well the gesture matches
    const confidence = this.calculateSwipeConfidence(distance, duration, minDistance, maxDuration);

    return this.createResult(RECOGNITION_STATUS.MATCHED, pattern, confidence);
  }

  /**
   * Check if modifier keys match between pattern and event
   * @param {ModifierState} patternModifiers - Expected modifier state
   * @param {ModifierState} eventModifiers - Actual modifier state
   * @returns {boolean} True if modifiers match
   */
  checkModifiersMatch(patternModifiers, eventModifiers) {
    // If no modifiers specified in pattern, any modifier state is acceptable
    if (!patternModifiers) {
      return true;
    }

    // Check each modifier key - all must match exactly
    return patternModifiers.alt === eventModifiers.alt &&
           patternModifiers.ctrl === eventModifiers.ctrl &&
           patternModifiers.shift === eventModifiers.shift &&
           patternModifiers.meta === eventModifiers.meta;
  }

  /**
   * Calculate confidence score for a swipe gesture
   * @param {number} distance - Actual distance traveled
   * @param {number} duration - Actual duration
   * @param {number} minDistance - Minimum required distance
   * @param {number} maxDuration - Maximum allowed duration
   * @returns {number} Confidence score (0.0 to 1.0)
   */
  calculateSwipeConfidence(distance, duration, minDistance, maxDuration) {
    // Base confidence on how much the gesture exceeds minimum requirements
    // and how well it fits within the duration constraint
    
    // Distance factor: higher is better (up to 2x minimum)
    const distanceFactor = Math.min(distance / minDistance, 2.0) / 2.0;
    
    // Duration factor: faster is better (closer to 0 is better)
    const durationFactor = 1.0 - (duration / maxDuration);
    
    // Weighted average (distance is more important)
    const confidence = (distanceFactor * 0.7) + (durationFactor * 0.3);
    
    return Math.max(0.0, Math.min(1.0, confidence));
  }
}
