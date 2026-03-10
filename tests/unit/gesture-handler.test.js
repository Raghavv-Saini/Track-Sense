/**
 * @fileoverview Unit tests for GestureHandler class
 */

import { GestureHandler } from '../../src/content/gesture-handler.js';
import { ACTION_TYPES, TIMING } from '../../src/shared/constants.js';

// Mock Chrome API
global.chrome = {
  runtime: {
    sendMessage: jest.fn()
  }
};

describe('GestureHandler', () => {
  let handler;
  let mockContext;

  beforeEach(() => {
    handler = new GestureHandler();
    mockContext = {
      targetElement: document.createElement('div'),
      pageUrl: 'https://example.com',
      gestureData: {
        status: 'matched',
        confidence: 0.9
      }
    };
    
    // Reset chrome mock
    chrome.runtime.sendMessage.mockClear();
  });

  describe('initialization', () => {
    it('should initialize with built-in action handlers', () => {
      expect(handler.actionHandlers.size).toBeGreaterThan(0);
      expect(handler.actionHandlers.has(ACTION_TYPES.NAVIGATE)).toBe(true);
      expect(handler.actionHandlers.has(ACTION_TYPES.SCROLL)).toBe(true);
      expect(handler.actionHandlers.has(ACTION_TYPES.TAB)).toBe(true);
      expect(handler.actionHandlers.has(ACTION_TYPES.SCRIPT)).toBe(true);
      expect(handler.actionHandlers.has(ACTION_TYPES.MEDIA)).toBe(true);
    });
  });

  describe('registerAction()', () => {
    it('should register a new action handler', () => {
      const customHandler = jest.fn().mockResolvedValue({ success: true });
      
      handler.registerAction('custom-action', customHandler);
      
      expect(handler.actionHandlers.has('custom-action')).toBe(true);
    });

    it('should throw error for invalid action type', () => {
      expect(() => {
        handler.registerAction(null, () => {});
      }).toThrow('Invalid action type');
      
      expect(() => {
        handler.registerAction(123, () => {});
      }).toThrow('Invalid action type');
    });

    it('should throw error for invalid handler', () => {
      expect(() => {
        handler.registerAction('test', 'not-a-function');
      }).toThrow('Handler must be a function');
      
      expect(() => {
        handler.registerAction('test', null);
      }).toThrow('Handler must be a function');
    });

    it('should allow overriding existing handlers', () => {
      const handler1 = jest.fn().mockResolvedValue({ success: true });
      const handler2 = jest.fn().mockResolvedValue({ success: true });
      
      handler.registerAction('test', handler1);
      handler.registerAction('test', handler2);
      
      expect(handler.actionHandlers.get('test')).toBe(handler2);
    });
  });

  describe('executeAction()', () => {
    it('should execute action with registered handler', async () => {
      const mockHandler = jest.fn().mockResolvedValue({ success: true });
      handler.registerAction('test-action', mockHandler);
      
      const gesture = {
        id: 'test-gesture',
        action: {
          type: 'test-action',
          parameters: { foo: 'bar' }
        }
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      
      expect(result.success).toBe(true);
      expect(mockHandler).toHaveBeenCalledWith({ foo: 'bar' }, mockContext);
    });

    it('should return error for invalid gesture', async () => {
      const result = await handler.executeAction(null, mockContext);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid gesture');
    });

    it('should return error for gesture without action', async () => {
      const gesture = {
        id: 'test-gesture'
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid gesture');
    });

    it('should return error for unregistered action type', async () => {
      const gesture = {
        id: 'test-gesture',
        action: {
          type: 'unknown-action',
          parameters: {}
        }
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('No handler registered');
    });

    it('should handle action handler errors', async () => {
      const mockHandler = jest.fn().mockRejectedValue(new Error('Handler error'));
      handler.registerAction('error-action', mockHandler);
      
      const gesture = {
        id: 'test-gesture',
        action: {
          type: 'error-action',
          parameters: {}
        }
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Action execution failed');
    });

    it('should pass empty parameters object if not provided', async () => {
      const mockHandler = jest.fn().mockResolvedValue({ success: true });
      handler.registerAction('test-action', mockHandler);
      
      const gesture = {
        id: 'test-gesture',
        action: {
          type: 'test-action'
        }
      };
      
      await handler.executeAction(gesture, mockContext);
      
      expect(mockHandler).toHaveBeenCalledWith({}, mockContext);
    });

    it('should warn if execution exceeds timeout', async () => {
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      // Create a slow handler
      const slowHandler = jest.fn().mockImplementation(async () => {
        await new Promise(resolve => setTimeout(resolve, TIMING.ACTION_EXECUTION_TIMEOUT_MS + 10));
        return { success: true };
      });
      
      handler.registerAction('slow-action', slowHandler);
      
      const gesture = {
        id: 'test-gesture',
        action: {
          type: 'slow-action',
          parameters: {}
        }
      };
      
      await handler.executeAction(gesture, mockContext);
      
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Action execution took')
      );
      
      consoleWarnSpy.mockRestore();
    });
  });

  describe('built-in action handlers', () => {
    it('should have navigate handler', async () => {
      const gesture = {
        id: 'test',
        action: {
          type: ACTION_TYPES.NAVIGATE,
          parameters: { direction: 'back' }
        }
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      expect(result.success).toBe(true);
    });

    it('should have scroll handler', async () => {
      const gesture = {
        id: 'test',
        action: {
          type: ACTION_TYPES.SCROLL,
          parameters: { direction: 'up', distance: 100 }
        }
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      expect(result.success).toBe(true);
    });

    it('should have tab handler', async () => {
      // Mock chrome.runtime.sendMessage to return success
      chrome.runtime.sendMessage.mockResolvedValue({ success: true });
      
      const gesture = {
        id: 'test',
        action: {
          type: ACTION_TYPES.TAB,
          parameters: { action: 'new' }
        }
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      expect(result.success).toBe(true);
      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({
        type: 'TAB_ACTION',
        action: 'new'
      });
    });

    it('should have script handler', async () => {
      const gesture = {
        id: 'test',
        action: {
          type: ACTION_TYPES.SCRIPT,
          parameters: { code: 'console.log("test")' }
        }
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      expect(result.success).toBe(true);
    });

    it('should have media handler', async () => {
      // Create a mock video element
      const video = document.createElement('video');
      video.play = jest.fn().mockResolvedValue();
      document.body.appendChild(video);
      
      const gesture = {
        id: 'test',
        action: {
          type: ACTION_TYPES.MEDIA,
          parameters: { action: 'play' }
        }
      };
      
      const result = await handler.executeAction(gesture, mockContext);
      expect(result.success).toBe(true);
      expect(video.play).toHaveBeenCalled();
      
      // Cleanup
      document.body.removeChild(video);
    });
  });

  describe('error logging', () => {
    it('should log errors with context', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      handler.logError('Test error', { foo: 'bar' });
      
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '[GestureHandler]',
        'Test error',
        { foo: 'bar' }
      );
      
      consoleErrorSpy.mockRestore();
    });
  });
});
