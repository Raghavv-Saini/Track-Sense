/**
 * @fileoverview Unit tests for EventInterceptor class
 * Tests event capture, modifier key tracking, and gesture flow decision logic
 */

import { EventInterceptor } from '../../src/content/event-interceptor.js';
import { TIMING } from '../../src/shared/constants.js';

// Polyfill PointerEvent for jsdom
if (typeof PointerEvent === 'undefined') {
  global.PointerEvent = class PointerEvent extends MouseEvent {
    constructor(type, params = {}) {
      super(type, params);
      this.pointerId = params.pointerId || 0;
      this.pressure = params.pressure || 0;
      this.pointerType = params.pointerType || 'mouse';
    }
  };
}

describe('EventInterceptor', () => {
  let interceptor;
  let mockOnPointerEvent;
  let mockShouldPreventDefault;

  beforeEach(() => {
    mockOnPointerEvent = jest.fn();
    mockShouldPreventDefault = jest.fn(() => false);
    
    interceptor = new EventInterceptor({
      onPointerEvent: mockOnPointerEvent,
      shouldPreventDefault: mockShouldPreventDefault
    });
  });

  afterEach(() => {
    if (interceptor.isCapturing) {
      interceptor.stopCapture();
    }
  });

  describe('initialization', () => {
    it('should initialize with default modifier state', () => {
      const modifiers = interceptor.getModifierState();
      expect(modifiers.alt).toBe(false);
      expect(modifiers.ctrl).toBe(false);
      expect(modifiers.shift).toBe(false);
      expect(modifiers.meta).toBe(false);
    });

    it('should not be capturing initially', () => {
      expect(interceptor.isCapturing).toBe(false);
    });

    it('should attach event listeners when initialized', () => {
      const addEventListenerSpy = jest.spyOn(document, 'addEventListener');
      
      interceptor.initialize();
      
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'pointerdown',
        expect.any(Function),
        expect.objectContaining({ passive: false, capture: true })
      );
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'pointermove',
        expect.any(Function),
        expect.objectContaining({ passive: false, capture: true })
      );
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'pointerup',
        expect.any(Function),
        expect.objectContaining({ passive: false, capture: true })
      );
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'pointercancel',
        expect.any(Function),
        expect.objectContaining({ passive: false, capture: true })
      );
      expect(interceptor.isCapturing).toBe(true);
      
      addEventListenerSpy.mockRestore();
    });

    it('should not initialize twice', () => {
      const addEventListenerSpy = jest.spyOn(document, 'addEventListener');
      
      interceptor.initialize();
      const callCount = addEventListenerSpy.mock.calls.length;
      
      interceptor.initialize();
      
      expect(addEventListenerSpy.mock.calls.length).toBe(callCount);
      
      addEventListenerSpy.mockRestore();
    });
  });

  describe('event capture', () => {
    beforeEach(() => {
      interceptor.initialize();
    });

    it('should capture pointerdown events', () => {
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      expect(mockOnPointerEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'down',
          pointerId: 1,
          x: 100,
          y: 200
        })
      );
    });

    it('should capture pointermove events', () => {
      // First pointerdown to start tracking
      const downEvent = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true
      });
      document.dispatchEvent(downEvent);
      
      mockOnPointerEvent.mockClear();
      
      // Then pointermove
      const moveEvent = new PointerEvent('pointermove', {
        pointerId: 1,
        clientX: 150,
        clientY: 250,
        bubbles: true
      });
      document.dispatchEvent(moveEvent);
      
      expect(mockOnPointerEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'move',
          pointerId: 1,
          x: 150,
          y: 250
        })
      );
    });

    it('should capture pointerup events', () => {
      const event = new PointerEvent('pointerup', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      expect(mockOnPointerEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'up',
          pointerId: 1
        })
      );
    });

    it('should capture pointercancel events', () => {
      const event = new PointerEvent('pointercancel', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      expect(mockOnPointerEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'cancel',
          pointerId: 1
        })
      );
    });
  });

  describe('modifier key tracking', () => {
    beforeEach(() => {
      interceptor.initialize();
    });

    it('should track Alt key from pointer events', () => {
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        altKey: true,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      const modifiers = interceptor.getModifierState();
      expect(modifiers.alt).toBe(true);
    });

    it('should track Ctrl key from pointer events', () => {
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        ctrlKey: true,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      const modifiers = interceptor.getModifierState();
      expect(modifiers.ctrl).toBe(true);
    });

    it('should track Shift key from pointer events', () => {
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        shiftKey: true,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      const modifiers = interceptor.getModifierState();
      expect(modifiers.shift).toBe(true);
    });

    it('should track Meta key from pointer events', () => {
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        metaKey: true,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      const modifiers = interceptor.getModifierState();
      expect(modifiers.meta).toBe(true);
    });

    it('should track multiple modifier keys simultaneously', () => {
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        altKey: true,
        ctrlKey: true,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      const modifiers = interceptor.getModifierState();
      expect(modifiers.alt).toBe(true);
      expect(modifiers.ctrl).toBe(true);
      expect(modifiers.shift).toBe(false);
      expect(modifiers.meta).toBe(false);
    });

    it('should include modifier state in normalized events', () => {
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        altKey: true,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      
      expect(mockOnPointerEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          modifiers: expect.objectContaining({
            alt: true,
            ctrl: false,
            shift: false,
            meta: false
          })
        })
      );
    });
  });

  describe('gesture flow decision logic', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      interceptor.initialize();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should call preventDefault when gesture is mapped', () => {
      mockShouldPreventDefault.mockReturnValue(true);
      
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true,
        cancelable: true
      });
      
      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      
      document.dispatchEvent(event);
      
      // Fast-forward past the OS gesture delay
      jest.advanceTimersByTime(TIMING.OS_GESTURE_DELAY_MS);
      
      expect(preventDefaultSpy).toHaveBeenCalled();
    });

    it('should NOT call preventDefault when gesture is not mapped', () => {
      mockShouldPreventDefault.mockReturnValue(false);
      
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true,
        cancelable: true
      });
      
      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      
      document.dispatchEvent(event);
      
      // Fast-forward past the OS gesture delay
      jest.advanceTimersByTime(TIMING.OS_GESTURE_DELAY_MS);
      
      expect(preventDefaultSpy).not.toHaveBeenCalled();
    });

    it('should delay preventDefault by OS_GESTURE_DELAY_MS', () => {
      mockShouldPreventDefault.mockReturnValue(true);
      
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true,
        cancelable: true
      });
      
      const preventDefaultSpy = jest.spyOn(event, 'preventDefault');
      
      document.dispatchEvent(event);
      
      // Should not be called immediately
      expect(preventDefaultSpy).not.toHaveBeenCalled();
      
      // Fast-forward to just before the delay
      jest.advanceTimersByTime(TIMING.OS_GESTURE_DELAY_MS - 1);
      expect(preventDefaultSpy).not.toHaveBeenCalled();
      
      // Fast-forward past the delay
      jest.advanceTimersByTime(1);
      expect(preventDefaultSpy).toHaveBeenCalled();
    });

    it('should pass event data to shouldPreventDefault callback', () => {
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        altKey: true,
        bubbles: true
      });
      
      document.dispatchEvent(event);
      jest.advanceTimersByTime(TIMING.OS_GESTURE_DELAY_MS);
      
      expect(mockShouldPreventDefault).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'down',
          pointerId: 1,
          x: 100,
          y: 200,
          modifiers: expect.objectContaining({
            alt: true
          })
        })
      );
    });

    it('should cancel preventDefault timer on pointercancel', () => {
      mockShouldPreventDefault.mockReturnValue(true);
      
      const downEvent = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true,
        cancelable: true
      });
      
      const cancelEvent = new PointerEvent('pointercancel', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true,
        cancelable: true
      });
      
      const preventDefaultSpy = jest.spyOn(downEvent, 'preventDefault');
      
      document.dispatchEvent(downEvent);
      
      // Cancel the gesture before the timer fires
      document.dispatchEvent(cancelEvent);
      
      // Fast-forward past the delay
      jest.advanceTimersByTime(TIMING.OS_GESTURE_DELAY_MS);
      
      // preventDefault should NOT be called because gesture was cancelled
      expect(preventDefaultSpy).not.toHaveBeenCalled();
    });

    it('should clear pending timer when new gesture starts', () => {
      mockShouldPreventDefault.mockReturnValue(true);
      
      const event1 = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true,
        cancelable: true
      });
      
      const event2 = new PointerEvent('pointerdown', {
        pointerId: 2,
        clientX: 300,
        clientY: 400,
        bubbles: true,
        cancelable: true
      });
      
      const preventDefaultSpy1 = jest.spyOn(event1, 'preventDefault');
      const preventDefaultSpy2 = jest.spyOn(event2, 'preventDefault');
      
      document.dispatchEvent(event1);
      
      // Start a new gesture before the first timer fires
      jest.advanceTimersByTime(TIMING.OS_GESTURE_DELAY_MS - 10);
      document.dispatchEvent(event2);
      
      // Fast-forward to complete the second timer
      jest.advanceTimersByTime(TIMING.OS_GESTURE_DELAY_MS);
      
      // Only the second event should have preventDefault called
      expect(preventDefaultSpy1).not.toHaveBeenCalled();
      expect(preventDefaultSpy2).toHaveBeenCalled();
    });
  });

  describe('cleanup', () => {
    it('should remove event listeners when stopped', () => {
      const removeEventListenerSpy = jest.spyOn(document, 'removeEventListener');
      
      interceptor.initialize();
      interceptor.stopCapture();
      
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'pointerdown',
        expect.any(Function),
        expect.objectContaining({ capture: true })
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'pointermove',
        expect.any(Function),
        expect.objectContaining({ capture: true })
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'pointerup',
        expect.any(Function),
        expect.objectContaining({ capture: true })
      );
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'pointercancel',
        expect.any(Function),
        expect.objectContaining({ capture: true })
      );
      expect(interceptor.isCapturing).toBe(false);
      
      removeEventListenerSpy.mockRestore();
    });

    it('should clear active pointers when stopped', () => {
      interceptor.initialize();
      
      const event = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true
      });
      document.dispatchEvent(event);
      
      expect(interceptor.activePointers.size).toBe(1);
      
      interceptor.stopCapture();
      
      expect(interceptor.activePointers.size).toBe(0);
    });

    it('should handle stopCapture when not capturing', () => {
      expect(() => {
        interceptor.stopCapture();
      }).not.toThrow();
    });
  });

  describe('pointer tracking', () => {
    beforeEach(() => {
      interceptor.initialize();
    });

    it('should track multiple simultaneous pointers', () => {
      const event1 = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true
      });
      const event2 = new PointerEvent('pointerdown', {
        pointerId: 2,
        clientX: 300,
        clientY: 400,
        bubbles: true
      });
      
      document.dispatchEvent(event1);
      document.dispatchEvent(event2);
      
      expect(interceptor.activePointers.size).toBe(2);
      expect(interceptor.activePointers.has(1)).toBe(true);
      expect(interceptor.activePointers.has(2)).toBe(true);
    });

    it('should remove pointer on pointerup', () => {
      const downEvent = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true
      });
      const upEvent = new PointerEvent('pointerup', {
        pointerId: 1,
        clientX: 150,
        clientY: 250,
        bubbles: true
      });
      
      document.dispatchEvent(downEvent);
      expect(interceptor.activePointers.size).toBe(1);
      
      document.dispatchEvent(upEvent);
      expect(interceptor.activePointers.size).toBe(0);
    });

    it('should remove pointer on pointercancel', () => {
      const downEvent = new PointerEvent('pointerdown', {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
        bubbles: true
      });
      const cancelEvent = new PointerEvent('pointercancel', {
        pointerId: 1,
        clientX: 150,
        clientY: 250,
        bubbles: true
      });
      
      document.dispatchEvent(downEvent);
      expect(interceptor.activePointers.size).toBe(1);
      
      document.dispatchEvent(cancelEvent);
      expect(interceptor.activePointers.size).toBe(0);
    });
  });
});
