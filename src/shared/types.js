/**
 * @fileoverview Core data structures for the Custom Gesture Extension
 * Defines types for pointer events, gesture patterns, recognition results, and actions
 */

/**
 * Represents the state of modifier keys during a gesture
 * @typedef {Object} ModifierState
 * @property {boolean} alt - Alt/Option key is pressed
 * @property {boolean} ctrl - Control key is pressed
 * @property {boolean} shift - Shift key is pressed
 * @property {boolean} meta - Meta/Command/Windows key is pressed
 */

/**
 * Normalized pointer event data from touch, mouse, or pen input
 * @typedef {Object} PointerEventData
 * @property {'down'|'move'|'up'|'cancel'} type - Type of pointer event
 * @property {number} pointerId - Unique identifier for this pointer
 * @property {number} x - X coordinate in viewport space
 * @property {number} y - Y coordinate in viewport space
 * @property {number} timestamp - Event timestamp in milliseconds
 * @property {number} [pressure] - Pressure value (0.0 to 1.0) for pressure-sensitive input
 * @property {ModifierState} modifiers - State of modifier keys when event occurred
 */

/**
 * Result of gesture recognition attempt
 * @typedef {Object} RecognitionResult
 * @property {'in_progress'|'matched'|'no_match'|'ambiguous'} status - Current recognition status
 * @property {GesturePattern} [matchedGesture] - The matched gesture pattern (if status is 'matched')
 * @property {number} confidence - Confidence score (0.0 to 1.0) for the match
 */

/**
 * Defines a gesture pattern that can be recognized
 * @typedef {Object} GesturePattern
 * @property {string} id - Unique identifier for this gesture
 * @property {string} name - Human-readable name
 * @property {'swipe'|'pinch'|'rotate'|'tap'|'custom'} type - Type of gesture
 * @property {number} fingerCount - Number of simultaneous touch points required
 * @property {ModifierState} modifiers - Required modifier key state (creates distinct patterns)
 * @property {GestureParameters} parameters - Type-specific parameters
 * @property {string} [sitePattern] - Domain pattern for site-specific gestures (e.g., "*.youtube.com")
 * @property {ActionParameters} action - Action to execute when gesture is recognized
 */

/**
 * Type-specific parameters for gesture recognition
 * @typedef {Object} GestureParameters
 * @property {'left'|'right'|'up'|'down'} [direction] - Direction for swipe gestures
 * @property {number} [minDistance] - Minimum distance in pixels for swipe gestures
 * @property {number} [maxDuration] - Maximum duration in milliseconds
 * @property {number} [minScale] - Minimum scale factor for pinch gestures
 * @property {number} [maxScale] - Maximum scale factor for pinch gestures
 * @property {number} [minAngle] - Minimum rotation angle in degrees
 * @property {number} [maxMovement] - Maximum movement in pixels for tap gestures
 * @property {PathPoint[]} [pathData] - Recorded path data for custom gestures
 */

/**
 * Point in a gesture path
 * @typedef {Object} PathPoint
 * @property {number} x - X coordinate
 * @property {number} y - Y coordinate
 * @property {number} timestamp - Timestamp in milliseconds
 */

/**
 * Parameters for action execution
 * @typedef {Object} ActionParameters
 * @property {'navigate'|'scroll'|'tab'|'script'|'clipboard'|'media'} type - Type of action
 * @property {string} [direction] - Direction for navigate/scroll actions
 * @property {string} [url] - URL for navigate action
 * @property {number} [distance] - Distance for scroll action
 * @property {string} [action] - Sub-action for tab/clipboard/media actions
 * @property {string} [code] - JavaScript code for script action
 * @property {string} [selector] - CSS selector for clipboard action
 * @property {number} [value] - Numeric value for media actions (volume, seek)
 */

/**
 * Context information for action execution
 * @typedef {Object} ExecutionContext
 * @property {HTMLElement} targetElement - Element where gesture was performed
 * @property {string} pageUrl - Current page URL
 * @property {RecognitionResult} gestureData - Recognition result data
 */

/**
 * Result of action execution
 * @typedef {Object} ActionResult
 * @property {boolean} success - Whether action executed successfully
 * @property {string} [error] - Error message if execution failed
 */

/**
 * Complete extension configuration
 * @typedef {Object} Configuration
 * @property {string} version - Configuration schema version
 * @property {GesturePattern[]} globalGestures - Gestures that apply to all sites
 * @property {SiteGestureMap} siteSpecificGestures - Site-specific gesture mappings
 * @property {ExtensionSettings} settings - Extension settings
 */

/**
 * Map of site patterns to gesture arrays
 * @typedef {Object.<string, GesturePattern[]>} SiteGestureMap
 */

/**
 * Extension settings
 * @typedef {Object} ExtensionSettings
 * @property {boolean} enabled - Whether extension is enabled
 * @property {boolean} visualFeedback - Whether to show visual feedback
 * @property {'os_first'|'custom_first'} gesturePriority - Gesture priority mode
 * @property {number} recognitionDelay - Delay in milliseconds before recognition
 * @property {boolean} debugMode - Whether debug mode is enabled
 */

/**
 * Stored gesture configuration
 * @typedef {Object} StoredGesture
 * @property {string} id - Unique identifier
 * @property {string} name - Human-readable name
 * @property {string} type - Gesture type
 * @property {number} fingerCount - Number of fingers
 * @property {ModifierState} modifiers - Modifier key state
 * @property {Object.<string, any>} parameters - Gesture parameters
 * @property {Object} action - Action configuration
 * @property {string} action.type - Action type
 * @property {Object.<string, any>} action.parameters - Action parameters
 * @property {string} [sitePattern] - Site pattern for site-specific gestures
 * @property {boolean} enabled - Whether gesture is enabled
 * @property {number} createdAt - Creation timestamp
 * @property {number} updatedAt - Last update timestamp
 */

/**
 * Runtime state maintained in content script
 * @typedef {Object} RuntimeState
 * @property {Map<number, PointerTrack>} activePointers - Currently active pointers
 * @property {RecognitionState} recognitionState - Current recognition state
 * @property {Configuration} currentConfiguration - Current configuration
 * @property {ModifierState} modifierState - Current modifier key state
 */

/**
 * Tracking data for a single pointer
 * @typedef {Object} PointerTrack
 * @property {number} pointerId - Pointer identifier
 * @property {number} startTime - Start timestamp
 * @property {number} startX - Starting X coordinate
 * @property {number} startY - Starting Y coordinate
 * @property {number} currentX - Current X coordinate
 * @property {number} currentY - Current Y coordinate
 * @property {PathPoint[]} path - Path of pointer movement
 * @property {Object} velocity - Current velocity
 * @property {number} velocity.x - X velocity
 * @property {number} velocity.y - Y velocity
 */

/**
 * Current state of gesture recognition
 * @typedef {Object} RecognitionState
 * @property {'idle'|'recognizing'|'matched'|'executing'} status - Recognition status
 * @property {GesturePattern[]} candidateGestures - Potential matching gestures
 * @property {Map<string, number>} confidenceScores - Confidence scores for candidates
 * @property {number} startTime - Recognition start timestamp
 */

/**
 * Error log entry
 * @typedef {Object} ErrorLog
 * @property {number} timestamp - Error timestamp
 * @property {'recognition'|'action'|'configuration'|'system'} category - Error category
 * @property {'info'|'warning'|'error'|'critical'} severity - Error severity
 * @property {string} message - Error message
 * @property {Object} context - Additional context
 * @property {string} [context.url] - Page URL
 * @property {string} [context.gestureId] - Gesture ID
 * @property {string} [context.actionType] - Action type
 * @property {string} [stack] - Stack trace
 */

// Export empty object to make this a module
export {};
