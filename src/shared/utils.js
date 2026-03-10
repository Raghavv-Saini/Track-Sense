/**
 * @fileoverview Utility functions for the Custom Gesture Extension
 */

/**
 * Create a default modifier state with all keys unpressed
 * @returns {ModifierState}
 */
export function createDefaultModifierState() {
  return {
    alt: false,
    ctrl: false,
    shift: false,
    meta: false
  };
}

/**
 * Compare two modifier states for equality
 * @param {ModifierState} a - First modifier state
 * @param {ModifierState} b - Second modifier state
 * @returns {boolean} True if states are equal
 */
export function modifierStatesEqual(a, b) {
  return a.alt === b.alt && 
         a.ctrl === b.ctrl && 
         a.shift === b.shift && 
         a.meta === b.meta;
}

/**
 * Calculate distance between two points
 * @param {number} x1 - First point X
 * @param {number} y1 - First point Y
 * @param {number} x2 - Second point X
 * @param {number} y2 - Second point Y
 * @returns {number} Distance in pixels
 */
export function calculateDistance(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate angle between two points in degrees
 * @param {number} x1 - First point X
 * @param {number} y1 - First point Y
 * @param {number} x2 - Second point X
 * @param {number} y2 - Second point Y
 * @returns {number} Angle in degrees (0-360)
 */
export function calculateAngle(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const radians = Math.atan2(dy, dx);
  const degrees = radians * (180 / Math.PI);
  return (degrees + 360) % 360;
}

/**
 * Determine swipe direction from displacement
 * @param {number} dx - X displacement
 * @param {number} dy - Y displacement
 * @returns {'left'|'right'|'up'|'down'|null} Direction or null if ambiguous
 */
export function determineSwipeDirection(dx, dy) {
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  
  if (absDx < 10 && absDy < 10) return null;
  
  if (absDx > absDy) {
    return dx > 0 ? 'right' : 'left';
  } else {
    return dy > 0 ? 'down' : 'up';
  }
}

/**
 * Check if a URL matches a site pattern
 * @param {string} url - Full URL to check
 * @param {string} pattern - Site pattern (e.g., "youtube.com", "*.github.com")
 * @returns {boolean} True if URL matches pattern
 */
export function matchesSitePattern(url, pattern) {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;
    
    const regexPattern = pattern
      .replace(/\./g, '\\.')
      .replace(/\*/g, '.*');
    const regex = new RegExp('^^' + regexPattern + 'src/shared/utils.js', 'i');
    
    return regex.test(hostname);
  } catch (e) {
    return false;
  }
}

/**
 * Normalize coordinates for high-DPI displays
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @returns {{x: number, y: number}} Normalized coordinates
 */
export function normalizeCoordinates(x, y) {
  const dpr = window.devicePixelRatio || 1;
  return {
    x: x * dpr,
    y: y * dpr
  };
}

/**
 * Debounce a function
 * @param {Function} func - Function to debounce
 * @param {number} wait - Wait time in milliseconds
 * @returns {Function} Debounced function
 */
export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}
