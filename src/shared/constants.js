/**
 * @fileoverview Constants and configuration values for the Custom Gesture Extension
 * Defines timing thresholds, recognition parameters, and default values
 */

/**
 * Timing thresholds for gesture recognition and action execution
 */
export const TIMING = {
  /** Maximum time for gesture recognition after completion (Requirement 1.1) */
  RECOGNITION_TIMEOUT_MS: 100,
  
  /** Maximum time for action execution after recognition (Requirement 5.1) */
  ACTION_EXECUTION_TIMEOUT_MS: 50,
  
  /** Debounce interval for gesture recognition calculations (Requirement 8.5) */
  RECOGNITION_DEBOUNCE_MS: 16, // 60fps
  
  /** Delay before preventDefault to allow OS gestures (Requirement 4.3) */
  OS_GESTURE_DELAY_MS: 50,
  
  /** Maximum time for gesture mapping check (Requirement 2.2) */
  MAPPING_CHECK_TIMEOUT_MS: 50,
  
  /** Maximum event processing time (Requirement 8.2) */
  MAX_EVENT_PROCESSING_MS: 5,
  
  /** Visual feedback fade out duration */
  FEEDBACK_FADE_MS: 500,
  
  /** Idle timeout before reducing CPU usage (Requirement 8.4) */
  IDLE_TIMEOUT_MS: 30000 // 30 seconds
};

/**
 * Default gesture recognition parameters
 */
export const GESTURE_DEFAULTS = {
  /** Minimum distance for swipe gestures (pixels) */
  SWIPE_MIN_DISTANCE: 50,
  
  /** Maximum duration for swipe gestures (milliseconds) */
  SWIPE_MAX_DURATION: 500,
  
  /** Maximum movement for tap gestures (pixels) */
  TAP_MAX_MOVEMENT: 10,
  
  /** Maximum duration for tap gestures (milliseconds) */
  TAP_MAX_DURATION: 300,
  
  /** Minimum scale change for pinch gestures */
  PINCH_MIN_SCALE: 0.5,
  
  /** Maximum scale change for pinch gestures */
  PINCH_MAX_SCALE: 2.0,
  
  /** Minimum rotation angle for rotate gestures (degrees) */
  ROTATE_MIN_ANGLE: 15,
  
  /** Default sensitivity for custom gesture matching (0.0 to 1.0) */
  CUSTOM_GESTURE_SENSITIVITY: 0.8,
  
  /** Similarity threshold for gesture conflict detection */
  CONFLICT_SIMILARITY_THRESHOLD: 0.9
};

/**
 * Maximum supported touch points (Requirement 1.4)
 */
export const MAX_TOUCH_POINTS = 5;

/**
 * Performance limits
 */
export const PERFORMANCE = {
  /** Maximum memory usage during normal operation (Requirement 8.1) */
  MAX_MEMORY_MB: 50,
  
  /** Target frame rate for visual feedback */
  TARGET_FPS: 60
};

/**
 * Storage keys for Chrome storage API
 */
export const STORAGE_KEYS = {
  /** Configuration storage key */
  CONFIG: 'gesture_configuration',
  
  /** Settings storage key */
  SETTINGS: 'extension_settings',
  
  /** Debug logs storage key */
  DEBUG_LOGS: 'debug_logs'
};

/**
 * Default extension settings
 */
export const DEFAULT_SETTINGS = {
  enabled: true,
  visualFeedback: true,
  gesturePriority: 'os_first',
  recognitionDelay: TIMING.OS_GESTURE_DELAY_MS,
  debugMode: false
};

/**
 * Configuration schema version
 */
export const CONFIG_VERSION = '1.0';

/**
 * Message types for content script <-> service worker communication
 */
export const MESSAGE_TYPES = {
  GET_CONFIG: 'GET_CONFIG',
  CONFIG_UPDATE: 'CONFIG_UPDATE',
  RELOAD_CONFIG: 'RELOAD_CONFIG',
  TOGGLE_ENABLED: 'TOGGLE_ENABLED',
  GESTURE_EXECUTED: 'GESTURE_EXECUTED',
  LOG_DEBUG: 'LOG_DEBUG'
};

/**
 * Gesture types
 */
export const GESTURE_TYPES = {
  SWIPE: 'swipe',
  PINCH: 'pinch',
  ROTATE: 'rotate',
  TAP: 'tap',
  CUSTOM: 'custom'
};

/**
 * Action types
 */
export const ACTION_TYPES = {
  NAVIGATE: 'navigate',
  SCROLL: 'scroll',
  TAB: 'tab',
  SCRIPT: 'script',
  CLIPBOARD: 'clipboard',
  MEDIA: 'media'
};

/**
 * Recognition status values
 */
export const RECOGNITION_STATUS = {
  IDLE: 'idle',
  IN_PROGRESS: 'in_progress',
  MATCHED: 'matched',
  NO_MATCH: 'no_match',
  AMBIGUOUS: 'ambiguous',
  RECOGNIZING: 'recognizing',
  EXECUTING: 'executing'
};

/**
 * Preset site patterns for common websites
 */
export const PRESET_SITES = {
  YOUTUBE: 'youtube.com',
  GITHUB: 'github.com',
  GMAIL: 'gmail.com'
};

/**
 * Visual feedback colors
 */
export const FEEDBACK_COLORS = {
  IN_PROGRESS: '#2196F3', // Blue
  SUCCESS: '#4CAF50',     // Green
  FAILURE: '#F44336'      // Red
};

/**
 * Error severity levels
 */
export const ERROR_SEVERITY = {
  INFO: 'info',
  WARNING: 'warning',
  ERROR: 'error',
  CRITICAL: 'critical'
};

/**
 * Error categories
 */
export const ERROR_CATEGORY = {
  RECOGNITION: 'recognition',
  ACTION: 'action',
  CONFIGURATION: 'configuration',
  SYSTEM: 'system'
};
