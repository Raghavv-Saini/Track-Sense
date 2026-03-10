/**
 * @fileoverview Unit tests for GestureRecognizer class
 */

import { GestureRecognizer } from '../../src/content/gesture-recognizer.js';
import { RECOGNITION_STATUS, MAX_TOUCH_POINTS } from '../../src/shared/constants.js';
import { createDefaultModifierState } from '../../src/shared/utils.js';

describe('GestureRecognizer', () => {
  let recognizer;

  beforeEach(() => {
    recognizer = new GestureRecognizer();
  });

  describe('initialization', () => {
    it('should initialize with empty state', () => {
      expect(recognizer.activePointers.size).toBe(0);
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IDLE);
      expect(recognizer.patterns).toEqual([]);
    });
  });

  describe('reset()', () => {
    it('should clear all active pointers and reset state', () => {
      // Add some pointers
      const event1 = createPointerEvent('down', 1, 100, 100, 1000);
      recognizer.processEvent(event1);
      
      expect(recognizer.activePointers.size).toBe(1);
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IN_PROGRESS);

      // Reset
      recognizer.reset();

      expect(recognizer.activePointers.size).toBe(0);
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IDLE);
      expect(recognizer.recognitionState.candidateGestures).toEqual([]);
      expect(recognizer.recognitionState.confidenceScores.size).toBe(0);
    });
  });

  describe('loadPatterns()', () => {
    it('should load gesture patterns', () => {
      const patterns = [
        { id: 'swipe-left', type: 'swipe', fingerCount: 1 },
        { id: 'swipe-right', type: 'swipe', fingerCount: 1 }
      ];

      recognizer.loadPatterns(patterns);

      expect(recognizer.patterns).toEqual(patterns);
    });

    it('should handle null patterns', () => {
      recognizer.loadPatterns(null);
      expect(recognizer.patterns).toEqual([]);
    });
  });

  describe('processEvent() - pointer tracking', () => {
    it('should track a single pointer down event', () => {
      const event = createPointerEvent('down', 1, 100, 100, 1000);
      const result = recognizer.processEvent(event);

      expect(result.status).toBe(RECOGNITION_STATUS.IN_PROGRESS);
      expect(recognizer.activePointers.size).toBe(1);
      
      const track = recognizer.activePointers.get(1);
      expect(track.pointerId).toBe(1);
      expect(track.startX).toBe(100);
      expect(track.startY).toBe(100);
      expect(track.currentX).toBe(100);
      expect(track.currentY).toBe(100);
      expect(track.path.length).toBe(1);
    });

    it('should track multiple simultaneous pointers', () => {
      const event1 = createPointerEvent('down', 1, 100, 100, 1000);
      const event2 = createPointerEvent('down', 2, 200, 200, 1010);

      recognizer.processEvent(event1);
      recognizer.processEvent(event2);

      expect(recognizer.activePointers.size).toBe(2);
      expect(recognizer.activePointers.has(1)).toBe(true);
      expect(recognizer.activePointers.has(2)).toBe(true);
    });

    it('should enforce MAX_TOUCH_POINTS limit', () => {
      // Add MAX_TOUCH_POINTS pointers
      for (let i = 0; i < MAX_TOUCH_POINTS; i++) {
        const event = createPointerEvent('down', i, 100 + i * 10, 100, 1000 + i);
        recognizer.processEvent(event);
      }

      expect(recognizer.activePointers.size).toBe(MAX_TOUCH_POINTS);

      // Try to add one more
      const extraEvent = createPointerEvent('down', MAX_TOUCH_POINTS, 500, 500, 2000);
      const result = recognizer.processEvent(extraEvent);

      expect(result.status).toBe(RECOGNITION_STATUS.NO_MATCH);
      expect(recognizer.activePointers.size).toBe(MAX_TOUCH_POINTS);
    });

    it('should update pointer position on move', () => {
      const downEvent = createPointerEvent('down', 1, 100, 100, 1000);
      const moveEvent = createPointerEvent('move', 1, 150, 120, 1050);

      recognizer.processEvent(downEvent);
      recognizer.processEvent(moveEvent);

      const track = recognizer.activePointers.get(1);
      expect(track.currentX).toBe(150);
      expect(track.currentY).toBe(120);
      expect(track.path.length).toBe(2);
    });

    it('should remove pointer on up event', () => {
      const downEvent = createPointerEvent('down', 1, 100, 100, 1000);
      const upEvent = createPointerEvent('up', 1, 150, 120, 1100);

      recognizer.processEvent(downEvent);
      expect(recognizer.activePointers.size).toBe(1);

      recognizer.processEvent(upEvent);
      expect(recognizer.activePointers.size).toBe(0);
    });

    it('should remove pointer on cancel event', () => {
      const downEvent = createPointerEvent('down', 1, 100, 100, 1000);
      const cancelEvent = createPointerEvent('cancel', 1, 150, 120, 1100);

      recognizer.processEvent(downEvent);
      expect(recognizer.activePointers.size).toBe(1);

      recognizer.processEvent(cancelEvent);
      expect(recognizer.activePointers.size).toBe(0);
    });
  });

  describe('velocity calculation', () => {
    it('should calculate velocity from pointer movement', () => {
      const downEvent = createPointerEvent('down', 1, 100, 100, 1000);
      const moveEvent = createPointerEvent('move', 1, 200, 150, 1100);

      recognizer.processEvent(downEvent);
      recognizer.processEvent(moveEvent);

      const track = recognizer.activePointers.get(1);
      expect(track.velocity.x).toBeCloseTo(1.0, 1); // 100px / 100ms = 1.0 px/ms
      expect(track.velocity.y).toBeCloseTo(0.5, 1); // 50px / 100ms = 0.5 px/ms
    });

    it('should return zero velocity for non-existent pointer', () => {
      const velocity = recognizer.calculateVelocity(999);
      expect(velocity.x).toBe(0);
      expect(velocity.y).toBe(0);
    });

    it('should update velocity on subsequent moves', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 0, 0, 1000));
      recognizer.processEvent(createPointerEvent('move', 1, 100, 0, 1100));
      recognizer.processEvent(createPointerEvent('move', 1, 150, 0, 1150));

      const track = recognizer.activePointers.get(1);
      expect(track.velocity.x).toBeCloseTo(1.0, 1); // 50px / 50ms = 1.0 px/ms
    });
  });

  describe('direction calculation', () => {
    it('should calculate right direction', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));
      recognizer.processEvent(createPointerEvent('move', 1, 200, 105, 1100));

      const direction = recognizer.calculateDirection(1);
      expect(direction).toBe('right');
    });

    it('should calculate left direction', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 200, 100, 1000));
      recognizer.processEvent(createPointerEvent('move', 1, 100, 105, 1100));

      const direction = recognizer.calculateDirection(1);
      expect(direction).toBe('left');
    });

    it('should calculate up direction', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 100, 200, 1000));
      recognizer.processEvent(createPointerEvent('move', 1, 105, 100, 1100));

      const direction = recognizer.calculateDirection(1);
      expect(direction).toBe('up');
    });

    it('should calculate down direction', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));
      recognizer.processEvent(createPointerEvent('move', 1, 105, 200, 1100));

      const direction = recognizer.calculateDirection(1);
      expect(direction).toBe('down');
    });

    it('should return null for non-existent pointer', () => {
      const direction = recognizer.calculateDirection(999);
      expect(direction).toBeNull();
    });

    it('should return null for minimal movement', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));
      recognizer.processEvent(createPointerEvent('move', 1, 102, 103, 1100));

      const direction = recognizer.calculateDirection(1);
      expect(direction).toBeNull();
    });
  });

  describe('distance calculation', () => {
    it('should calculate distance traveled', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 0, 0, 1000));
      recognizer.processEvent(createPointerEvent('move', 1, 30, 40, 1100));

      const distance = recognizer.calculateDistance(1);
      expect(distance).toBe(50); // 3-4-5 triangle
    });

    it('should return zero for non-existent pointer', () => {
      const distance = recognizer.calculateDistance(999);
      expect(distance).toBe(0);
    });

    it('should calculate distance from start to current position', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));
      recognizer.processEvent(createPointerEvent('move', 1, 150, 100, 1050));
      recognizer.processEvent(createPointerEvent('move', 1, 200, 100, 1100));

      const distance = recognizer.calculateDistance(1);
      expect(distance).toBe(100); // Total displacement from start
    });
  });

  describe('getActivePointerCount()', () => {
    it('should return zero initially', () => {
      expect(recognizer.getActivePointerCount()).toBe(0);
    });

    it('should return correct count with active pointers', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));
      expect(recognizer.getActivePointerCount()).toBe(1);

      recognizer.processEvent(createPointerEvent('down', 2, 200, 200, 1010));
      expect(recognizer.getActivePointerCount()).toBe(2);

      recognizer.processEvent(createPointerEvent('up', 1, 150, 150, 1100));
      expect(recognizer.getActivePointerCount()).toBe(1);
    });
  });

  describe('recognition state management', () => {
    it('should transition from IDLE to IN_PROGRESS on first pointer down', () => {
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IDLE);

      recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));

      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IN_PROGRESS);
      expect(recognizer.recognitionState.startTime).toBe(1000);
    });

    it('should reset state when all pointers are up', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));
      recognizer.processEvent(createPointerEvent('down', 2, 200, 200, 1010));
      
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IN_PROGRESS);

      recognizer.processEvent(createPointerEvent('up', 1, 150, 150, 1100));
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IN_PROGRESS);

      recognizer.processEvent(createPointerEvent('up', 2, 250, 250, 1110));
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IDLE);
    });

    it('should reset state on cancel', () => {
      recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IN_PROGRESS);

      recognizer.processEvent(createPointerEvent('cancel', 1, 100, 100, 1050));
      expect(recognizer.recognitionState.status).toBe(RECOGNITION_STATUS.IDLE);
    });
  });
});

/**
 * Helper function to create a pointer event data object
 * @param {string} type - Event type
 * @param {number} pointerId - Pointer ID
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @param {number} timestamp - Timestamp
 * @param {Object} modifiers - Optional modifier state override
 * @returns {PointerEventData}
 */
function createPointerEvent(type, pointerId, x, y, timestamp, modifiers = null) {
  const defaultModifiers = createDefaultModifierState();
  return {
    type,
    pointerId,
    x,
    y,
    timestamp,
    pressure: 1.0,
    modifiers: modifiers ? { ...defaultModifiers, ...modifiers } : defaultModifiers
  };
}


describe('swipe pattern matching', () => {
  let recognizer;
  let swipeLeftPattern, swipeRightPattern, swipeUpPattern, swipeDownPattern;

  beforeEach(() => {
    recognizer = new GestureRecognizer();
    
    // Define test patterns
    swipeLeftPattern = {
      id: 'swipe-left',
      name: 'Swipe Left',
      type: 'swipe',
      fingerCount: 1,
      modifiers: { alt: false, ctrl: false, shift: false, meta: false },
      parameters: {
        direction: 'left',
        minDistance: 50,
        maxDuration: 500
      }
    };

    swipeRightPattern = {
      id: 'swipe-right',
      name: 'Swipe Right',
      type: 'swipe',
      fingerCount: 1,
      modifiers: { alt: false, ctrl: false, shift: false, meta: false },
      parameters: {
        direction: 'right',
        minDistance: 50,
        maxDuration: 500
      }
    };

    swipeUpPattern = {
      id: 'swipe-up',
      name: 'Swipe Up',
      type: 'swipe',
      fingerCount: 1,
      modifiers: { alt: false, ctrl: false, shift: false, meta: false },
      parameters: {
        direction: 'up',
        minDistance: 50,
        maxDuration: 500
      }
    };

    swipeDownPattern = {
      id: 'swipe-down',
      name: 'Swipe Down',
      type: 'swipe',
      fingerCount: 1,
      modifiers: { alt: false, ctrl: false, shift: false, meta: false },
      parameters: {
        direction: 'down',
        minDistance: 50,
        maxDuration: 500
      }
    };
  });

  it('should recognize a left swipe gesture', () => {
    recognizer.loadPatterns([swipeLeftPattern]);

    // Perform a left swipe
    recognizer.processEvent(createPointerEvent('down', 1, 200, 100, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 150, 100, 1050));
    recognizer.processEvent(createPointerEvent('move', 1, 100, 100, 1100));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 50, 100, 1150));

    expect(result.status).toBe(RECOGNITION_STATUS.MATCHED);
    expect(result.matchedGesture).toBeDefined();
    expect(result.matchedGesture.id).toBe('swipe-left');
    expect(result.confidence).toBeGreaterThan(0);
  });

  it('should recognize a right swipe gesture', () => {
    recognizer.loadPatterns([swipeRightPattern]);

    // Perform a right swipe
    recognizer.processEvent(createPointerEvent('down', 1, 50, 100, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 100, 100, 1050));
    recognizer.processEvent(createPointerEvent('move', 1, 150, 100, 1100));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 200, 100, 1150));

    expect(result.status).toBe(RECOGNITION_STATUS.MATCHED);
    expect(result.matchedGesture.id).toBe('swipe-right');
  });

  it('should recognize an up swipe gesture', () => {
    recognizer.loadPatterns([swipeUpPattern]);

    // Perform an up swipe
    recognizer.processEvent(createPointerEvent('down', 1, 100, 200, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 100, 150, 1050));
    recognizer.processEvent(createPointerEvent('move', 1, 100, 100, 1100));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 100, 50, 1150));

    expect(result.status).toBe(RECOGNITION_STATUS.MATCHED);
    expect(result.matchedGesture.id).toBe('swipe-up');
  });

  it('should recognize a down swipe gesture', () => {
    recognizer.loadPatterns([swipeDownPattern]);

    // Perform a down swipe
    recognizer.processEvent(createPointerEvent('down', 1, 100, 50, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 100, 100, 1050));
    recognizer.processEvent(createPointerEvent('move', 1, 100, 150, 1100));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 100, 200, 1150));

    expect(result.status).toBe(RECOGNITION_STATUS.MATCHED);
    expect(result.matchedGesture.id).toBe('swipe-down');
  });

  it('should NOT match swipe with insufficient distance', () => {
    recognizer.loadPatterns([swipeLeftPattern]);

    // Perform a short swipe (less than 50px)
    recognizer.processEvent(createPointerEvent('down', 1, 100, 100, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 80, 100, 1050));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 70, 100, 1100));

    expect(result.status).toBe(RECOGNITION_STATUS.NO_MATCH);
  });

  it('should NOT match swipe that exceeds duration limit', () => {
    recognizer.loadPatterns([swipeLeftPattern]);

    // Perform a slow swipe (more than 500ms)
    recognizer.processEvent(createPointerEvent('down', 1, 200, 100, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 150, 100, 1300));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 50, 100, 1600));

    expect(result.status).toBe(RECOGNITION_STATUS.NO_MATCH);
  });

  it('should NOT match swipe in wrong direction', () => {
    recognizer.loadPatterns([swipeLeftPattern]);

    // Perform a right swipe when expecting left
    recognizer.processEvent(createPointerEvent('down', 1, 50, 100, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 100, 100, 1050));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 200, 100, 1100));

    expect(result.status).toBe(RECOGNITION_STATUS.NO_MATCH);
  });

  it('should match first pattern when multiple patterns loaded', () => {
    recognizer.loadPatterns([swipeLeftPattern, swipeRightPattern]);

    // Perform a left swipe
    recognizer.processEvent(createPointerEvent('down', 1, 200, 100, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 150, 100, 1050));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 50, 100, 1100));

    expect(result.status).toBe(RECOGNITION_STATUS.MATCHED);
    expect(result.matchedGesture.id).toBe('swipe-left');
  });

  it('should calculate confidence score based on distance and duration', () => {
    recognizer.loadPatterns([swipeLeftPattern]);

    // Perform a fast, long swipe (high confidence)
    recognizer.processEvent(createPointerEvent('down', 1, 300, 100, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 200, 100, 1050));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 50, 100, 1100));

    expect(result.status).toBe(RECOGNITION_STATUS.MATCHED);
    expect(result.confidence).toBeGreaterThan(0.5);
    expect(result.confidence).toBeLessThanOrEqual(1.0);
  });

  it('should match swipe with modifier keys', () => {
    const altSwipePattern = {
      ...swipeLeftPattern,
      id: 'alt-swipe-left',
      modifiers: { alt: true, ctrl: false, shift: false, meta: false }
    };
    recognizer.loadPatterns([altSwipePattern]);

    // Perform a left swipe with Alt key
    recognizer.processEvent(createPointerEvent('down', 1, 200, 100, 1000, { alt: true }));
    recognizer.processEvent(createPointerEvent('move', 1, 150, 100, 1050, { alt: true }));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 50, 100, 1100, { alt: true }));

    expect(result.status).toBe(RECOGNITION_STATUS.MATCHED);
    expect(result.matchedGesture.id).toBe('alt-swipe-left');
  });

  it('should NOT match swipe when modifier keys do not match', () => {
    const altSwipePattern = {
      ...swipeLeftPattern,
      id: 'alt-swipe-left',
      modifiers: { alt: true, ctrl: false, shift: false, meta: false }
    };
    recognizer.loadPatterns([altSwipePattern]);

    // Perform a left swipe WITHOUT Alt key
    recognizer.processEvent(createPointerEvent('down', 1, 200, 100, 1000));
    recognizer.processEvent(createPointerEvent('move', 1, 150, 100, 1050));
    const result = recognizer.processEvent(createPointerEvent('up', 1, 50, 100, 1100));

    expect(result.status).toBe(RECOGNITION_STATUS.NO_MATCH);
  });
});
