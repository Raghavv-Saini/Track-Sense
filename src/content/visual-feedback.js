/**
 * @fileoverview Visual Feedback - provides visual feedback during gesture recognition
 */

export class VisualFeedback {
  constructor() {
    this.overlay = null;
    this.trail = [];
    this.maxTrailPoints = 20;
  }

  /**
   * Initialize visual feedback overlay
   */
  initialize() {
    if (this.overlay) return;

    console.log('[VisualFeedback] Initializing overlay...');

    // Wait for body to exist
    if (!document.body) {
      console.log('[VisualFeedback] Body not ready, waiting...');
      setTimeout(() => this.initialize(), 100);
      return;
    }

    // Create overlay canvas
    this.overlay = document.createElement('div');
    this.overlay.id = 'gesture-feedback-overlay';
    this.overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      pointer-events: none;
      z-index: 999999;
    `;

    // Create SVG for drawing
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.style.cssText = 'width: 100%; height: 100%;';
    this.overlay.appendChild(this.svg);

    document.body.appendChild(this.overlay);
    console.log('[VisualFeedback] Overlay initialized and added to DOM');
  }

  /**
   * Show gesture start point
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  showStart(x, y) {
    console.log('[VisualFeedback] showStart called:', x, y);
    this.initialize();
    this.trail = [{ x, y }];
    this.render();
  }

  /**
   * Update gesture trail
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   */
  updateTrail(x, y) {
    if (!this.overlay) return;

    this.trail.push({ x, y });
    if (this.trail.length > this.maxTrailPoints) {
      this.trail.shift();
    }
    this.render();
  }

  /**
   * Show gesture completion
   * @param {boolean} success - Whether gesture was recognized
   */
  showComplete(success) {
    if (!this.overlay) return;

    // Flash effect
    const flash = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    if (this.trail.length > 0) {
      const last = this.trail[this.trail.length - 1];
      flash.setAttribute('cx', last.x);
      flash.setAttribute('cy', last.y);
      flash.setAttribute('r', '30');
      flash.setAttribute('fill', success ? '#34a853' : '#ea4335');
      flash.setAttribute('opacity', '0.6');
      this.svg.appendChild(flash);

      setTimeout(() => {
        flash.remove();
      }, 300);
    }

    // Clear trail after delay
    setTimeout(() => {
      this.clear();
    }, 500);
  }

  /**
   * Render the gesture trail
   */
  render() {
    if (!this.svg || this.trail.length === 0) return;

    // Clear previous trail
    while (this.svg.firstChild) {
      this.svg.removeChild(this.svg.firstChild);
    }

    // Draw trail line
    if (this.trail.length > 1) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const pathData = this.trail.map((point, i) => 
        `${i === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
      ).join(' ');
      
      path.setAttribute('d', pathData);
      path.setAttribute('stroke', '#4285f4');
      path.setAttribute('stroke-width', '3');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('opacity', '0.8');
      this.svg.appendChild(path);
    }

    // Draw start point
    const startPoint = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    startPoint.setAttribute('cx', this.trail[0].x);
    startPoint.setAttribute('cy', this.trail[0].y);
    startPoint.setAttribute('r', '8');
    startPoint.setAttribute('fill', '#4285f4');
    startPoint.setAttribute('opacity', '0.8');
    this.svg.appendChild(startPoint);

    // Draw current point
    if (this.trail.length > 1) {
      const currentPoint = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      const last = this.trail[this.trail.length - 1];
      currentPoint.setAttribute('cx', last.x);
      currentPoint.setAttribute('cy', last.y);
      currentPoint.setAttribute('r', '6');
      currentPoint.setAttribute('fill', '#4285f4');
      this.svg.appendChild(currentPoint);
    }
  }

  /**
   * Clear visual feedback
   */
  clear() {
    this.trail = [];
    if (this.svg) {
      while (this.svg.firstChild) {
        this.svg.removeChild(this.svg.firstChild);
      }
    }
  }

  /**
   * Remove overlay
   */
  destroy() {
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
      this.svg = null;
    }
    this.trail = [];
  }
}
