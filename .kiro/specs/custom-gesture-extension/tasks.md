# Implementation Plan: Custom Gesture Extension

## Overview

This implementation plan breaks down the custom gesture extension into incremental coding tasks. Each task builds on previous work, with property-based tests integrated throughout to catch errors early. The plan follows a bottom-up approach: core recognition → action execution → configuration → UI → polish.

## Tasks

- [x] 1. Set up project structure and core types
  - Create extension directory structure with src/, tests/, and manifest.json
  - Set up JavaScript configuration with ES6+ support
  - Install dependencies: webpack, jest, fast-check, babel
  - Define core data structures with JSDoc comments in src/shared/types.js (PointerEventData, GesturePattern, RecognitionResult, ModifierState, ActionParameters)
  - Create constants file with timing thresholds (100ms recognition, 50ms action execution, 16ms debounce)
  - _Requirements: 1.1, 1.4, 5.1, 8.5_

- [ ] 2. Implement Event Interceptor
  - [x] 2.1 Create EventInterceptor class in src/content/event-interceptor.js
    - Implement initialize() to attach pointer event listeners to document
    - Track pointerdown, pointermove, pointerup, pointercancel events
    - Implement getModifierState() to track Alt/Ctrl/Shift/Meta keys
    - Use { passive: false } option to allow preventDefault when needed
    - Implement complete gesture flow decision logic:
      1. Detect gesture through pointer event analysis
      2. Check if gesture (including modifier state) matches any configured Custom_Gesture
      3. If mapped: call preventDefault() and execute custom action
      4. If not mapped: do nothing (no preventDefault, no stopPropagation - allow normal browser/site behavior)
    - _Requirements: 1.6, 2.1, 2.2, 2.3, 2.4, 2.5_
  
  - [ ]* 2.2 Write property test for event capture
    - **Property 31: Complete event capture**
    - **Validates: Requirements 7.1**
  
  - [x] 2.3 Implement 50ms delay before preventDefault
    - Add timer-based delay mechanism
    - Only call preventDefault after gesture is confirmed as mapped
    - Ensure unmapped gestures allow normal browser/site behavior
    - _Requirements: 4.3, 4.5, 2.4, 2.5_
  
  - [ ]* 2.4 Write property test for preventDefault timing
    - **Property 24: Confirmed match before preventDefault**
    - **Validates: Requirements 4.5**
  
  - [ ]* 2.5 Write property test for event propagation for unmapped gestures
    - **Property 11: Event propagation for unmapped gestures**
    - **Validates: Requirements 2.5**

- [ ] 3. Implement Gesture Recognizer core
  - [x] 3.1 Create GestureRecognizer class in src/content/gesture-recognizer.js
    - Implement processEvent() to handle pointer events
    - Maintain activePointers Map to track multiple touch points
    - Calculate velocity, direction, and distance for each pointer
    - Implement reset() to clear recognition state
    - _Requirements: 1.4, 1.5, 2.1_
  
  - [ ]* 3.2 Write property test for feature tracking
    - **Property 5: Feature tracking**
    - **Validates: Requirements 1.5**
  
  - [ ]* 3.3 Write property test for multi-touch support
    - **Property 4: Multi-touch support**
    - **Validates: Requirements 1.4**

- [ ] 4. Implement swipe gesture recognition
  - [x] 4.1 Add swipe pattern matching to GestureRecognizer
    - Detect swipe direction (left, right, up, down) from displacement vector
    - Check minimum distance threshold (e.g., 50px)
    - Verify maximum duration (e.g., 500ms)
    - Return RecognitionResult with matched gesture or no_match
    - _Requirements: 1.1, 1.2, 1.3_
  
  - [ ]* 4.2 Write property test for recognition timing
    - **Property 1: Recognition timing**
    - **Validates: Requirements 1.1**
  
  - [ ]* 4.3 Write property test for no false positives
    - **Property 3: No false positives**
    - **Validates: Requirements 1.3**
  
  - [ ]* 4.4 Write unit tests for swipe edge cases
    - Test single-point swipe
    - Test swipe with insufficient distance
    - Test swipe that exceeds duration limit

- [ ] 5. Implement modifier key support
  - [x] 5.1 Add modifier key checking to pattern matching
    - Compare gesture modifiers with pattern modifiers
    - Treat modifier+gesture as completely distinct from plain gesture (e.g., Alt+swipe left vs swipe left)
    - Implement modifier key solution for Chrome gesture conflicts:
      - Plain gesture (e.g., swipe left) → Chrome default behavior (no preventDefault)
      - Modifier + gesture (e.g., Alt + swipe left) → Custom action (preventDefault)
    - _Requirements: 1.6, 3.9, 4.6, 4.7_
  
  - [ ]* 5.2 Write property test for modifier distinction
    - **Property 6: Modifier key distinction**
    - **Validates: Requirements 1.6**
  
  - [ ]* 5.3 Write property test for modifier creates distinct pattern
    - **Property 26: Modifier creates distinct pattern**
    - **Validates: Requirements 4.7**

- [ ] 6. Checkpoint - Ensure basic recognition works
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 7. Implement Configuration Manager
  - [x] 7.1 Create ConfigurationManager class in src/background/configuration-manager.js
    - Implement loadConfiguration() using chrome.storage.sync
    - Implement saveConfiguration() with error handling
    - Implement getGesturesForSite() with URL domain pattern matching
    - Implement setGesture() and removeGesture()
    - Support both global and site-specific gesture storage
    - Implement site-specific priority over global gestures
    - Add preset gesture templates for common sites:
      - youtube.com: media control gestures (play/pause, seek, volume)
      - github.com: navigation gestures (file/repo navigation)
      - gmail.com: email action gestures (archive, delete, compose)
    - _Requirements: 3.2, 3.3, 3.4, 3.6, 3.7, 3.8, 2.7_
  
  - [ ]* 7.2 Write property test for configuration round-trip
    - **Property 15: Configuration persistence round-trip**
    - **Validates: Requirements 3.3**
  
  - [ ]* 7.3 Write property test for site pattern domain matching
    - **Property 18: Site pattern domain matching**
    - **Validates: Requirements 3.6, 3.7**
  
  - [ ]* 7.4 Write property test for site-specific priority
    - **Property 13: Site-specific priority**
    - **Validates: Requirements 2.7**
  
  - [ ]* 7.5 Write unit tests for configuration edge cases
    - Test empty configuration
    - Test invalid site patterns
    - Test storage quota exceeded

- [ ] 8. Implement Gesture Handler and action system
  - [x] 8.1 Create GestureHandler class in src/content/gesture-handler.js
    - Implement executeAction() with action type routing
    - Implement registerAction() for pluggable actions
    - Add error handling and logging for failed actions
    - Support site-specific action execution
    - _Requirements: 5.1, 5.3_
  
  - [ ]* 8.2 Write property test for action execution timing
    - **Property 27: Action execution timing**
    - **Validates: Requirements 5.1**
  
  - [ ]* 8.3 Write property test for action failure logging
    - **Property 28: Action failure logging**
    - **Validates: Requirements 5.3**

- [ ] 9. Implement built-in actions
  - [x] 9.1 Implement navigation action
    - Support back, forward, and URL navigation
    - Use window.history API and window.location
    - _Requirements: 5.2_
  
  - [x] 9.2 Implement scroll action
    - Support up, down, left, right scrolling with distance parameter
    - Use window.scrollBy()
    - _Requirements: 5.2, 5.4_
  
  - [x] 9.3 Implement tab management action
    - Support new tab, close tab, next/prev tab
    - Use chrome.tabs API via message to service worker
    - _Requirements: 5.2_
  
  - [x] 9.4 Implement custom script action
    - Execute user-provided JavaScript in page context
    - Sanitize input to prevent code injection
    - _Requirements: 5.2, 5.5, 9.2_
  
  - [x] 9.5 Implement media control action for site-specific gestures
    - Support play/pause, seek, volume actions
    - Implement for youtube.com as example (detect video element, control playback)
    - Support generic video element control for other sites
    - _Requirements: 5.2, 3.6, 3.8_
  
  - [ ]* 9.6 Write property test for script sanitization
    - **Property 38: Script sanitization**
    - **Validates: Requirements 9.2**
  
  - [ ]* 9.7 Write unit tests for each action type
    - Test navigate action with back/forward/URL
    - Test scroll action with different directions
    - Test tab actions
    - Test script execution in page context
    - Test media control actions on YouTube

- [ ]* 10. Write property test for action parameter passing
  - **Property 29: Action parameter passing**
  - **Validates: Requirements 5.4**

- [ ] 11. Implement gesture flow coordination
  - [ ] 11.1 Create main content script in src/content/content-script.js
    - Wire EventInterceptor → GestureRecognizer → GestureHandler
    - Implement complete gesture flow:
      1. User performs gesture
      2. Extension detects gesture through Gesture_Recognizer
      3. Extension checks if gesture (including modifier state) is mapped
      4. If mapped → execute custom action and prevent default behavior
      5. If not mapped → allow normal browser/site behavior (no interference)
    - Ensure unmapped gestures pass through unchanged (no preventDefault, no stopPropagation)
    - Include modifier state in gesture matching
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  
  - [ ]* 11.2 Write property test for gesture detection initiates flow
    - **Property 7: Gesture detection initiates flow**
    - **Validates: Requirements 2.1**
  
  - [ ]* 11.3 Write property test for mapping check before action
    - **Property 8: Mapping check before action**
    - **Validates: Requirements 2.2**
  
  - [ ]* 11.4 Write property test for mapped gesture execution
    - **Property 9: Mapped gesture execution**
    - **Validates: Requirements 2.3**
  
  - [ ]* 11.5 Write property test for default behavior preservation
    - **Property 10: Default behavior preservation**
    - **Validates: Requirements 2.4**
  
  - [ ]* 11.6 Write property test for mapping check performance
    - **Property 12: Mapping check performance**
    - **Validates: Requirements 2.6**

- [ ] 12. Checkpoint - Ensure end-to-end flow works
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Implement Service Worker
  - [x] 13.1 Create service worker in src/background/service-worker.js
    - Set up message listener for content script communication
    - Handle GET_CONFIG, GESTURE_EXECUTED, LOG_DEBUG messages
    - Send CONFIG_UPDATE messages when configuration changes
    - Initialize ConfigurationManager
    - _Requirements: 3.5_
  
  - [ ]* 13.2 Write property test for live configuration updates
    - **Property 17: Live configuration updates**
    - **Validates: Requirements 3.5**

- [ ] 14. Implement Visual Feedback overlay
  - [ ] 14.1 Create VisualFeedback class in src/content/visual-feedback.js
    - Create canvas overlay with pointer-events: none
    - Implement showGesturePath() to draw gesture trail
    - Implement showSuccess() and showFailure() with color coding
    - Use requestAnimationFrame for smooth rendering
    - Fade out after 500ms
    - _Requirements: 6.1, 6.2, 6.3, 6.5_
  
  - [ ]* 14.2 Write property test for overlay non-interference
    - **Property 30: Overlay non-interference**
    - **Validates: Requirements 6.5**
  
  - [ ]* 14.3 Write unit test for visual feedback toggle
    - Test that feedback can be disabled via settings

- [ ] 15. Implement advanced gesture patterns
  - [ ] 15.1 Add tap gesture recognition
    - Detect quick down-up with minimal movement
    - Support multi-finger taps
    - _Requirements: 1.4_
  
  - [ ] 15.2 Add pinch gesture recognition
    - Track two-finger distance changes
    - Calculate scale factor
    - _Requirements: 1.4_
  
  - [ ] 15.3 Add rotate gesture recognition
    - Track two-finger angle changes
    - Calculate rotation angle
    - _Requirements: 1.4_
  
  - [ ]* 15.4 Write unit tests for advanced gestures
    - Test tap with different finger counts
    - Test pinch in/out
    - Test clockwise/counterclockwise rotation

- [ ] 16. Implement gesture recording
  - [ ] 16.1 Add recording mode to GestureRecognizer
    - Capture all pointer events during recording
    - Store raw path data
    - Normalize captured data (scale, center)
    - Capture modifier key state during recording
    - _Requirements: 7.1, 7.2, 7.6_
  
  - [ ]* 16.2 Write property test for gesture normalization
    - **Property 32: Gesture normalization**
    - **Validates: Requirements 7.2**
  
  - [ ]* 16.3 Write property test for modifier capture
    - **Property 35: Modifier capture in recording**
    - **Validates: Requirements 7.6**

- [ ] 17. Implement custom gesture matching
  - [ ] 17.1 Add Dynamic Time Warping (DTW) algorithm for path matching
    - Compare recorded path with live gesture path
    - Calculate similarity score
    - Apply sensitivity threshold
    - _Requirements: 7.4, 7.5_
  
  - [ ]* 17.2 Write property test for conflict detection
    - **Property 33: Conflict detection**
    - **Validates: Requirements 7.4**
  
  - [ ]* 17.3 Write property test for sensitivity
    - **Property 34: Sensitivity affects recognition**
    - **Validates: Requirements 7.5**

- [ ] 18. Implement gesture disambiguation
  - [ ] 18.1 Add candidate tracking to GestureRecognizer
    - Maintain list of potential matches with confidence scores
    - Wait for distinguishing features before committing
    - _Requirements: 1.2_
  
  - [ ]* 18.2 Write property test for disambiguation
    - **Property 2: Disambiguation delay**
    - **Validates: Requirements 1.2**

- [ ] 19. Checkpoint - Ensure advanced features work
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 20. Implement Options Page UI
  - [ ] 20.1 Create options.html and options.js in src/ui/
    - Build gesture library view showing all configured gestures
    - Add gesture creation form with recording button
    - Add action mapping interface
    - Add site pattern input for site-specific gestures with examples (youtube.com, github.com, gmail.com)
    - Add preset template selector for common sites (YouTube media controls, GitHub navigation, Gmail actions)
    - Add modifier key selection (Alt, Ctrl, Shift) for gesture patterns
    - Implement conflict detection UI: when user maps a gesture that conflicts with Chrome defaults, suggest adding a modifier key
    - Add settings panel (enable/disable, visual feedback, priority)
    - _Requirements: 3.1, 3.4, 3.6, 3.8, 4.4, 4.8, 4.9, 6.4_
  
  - [ ]* 20.2 Write unit tests for UI interactions
    - Test gesture creation flow
    - Test action mapping
    - Test settings changes
    - Test modifier key selection

- [ ] 21. Implement Popup UI
  - [ ] 21.1 Create popup.html and popup.js in src/ui/
    - Show quick toggle for enable/disable
    - Show active gestures for current site
    - Add link to full options page
    - _Requirements: 3.4_

- [ ] 22. Implement action validation
  - [ ] 22.1 Add validation logic to ConfigurationManager
    - Check that action types are supported
    - Validate action parameters
    - Reject invalid configurations
    - _Requirements: 3.2_
  
  - [ ]* 22.2 Write property test for action validation
    - **Property 14: Action validation**
    - **Validates: Requirements 3.2**
  
  - [ ]* 22.3 Write property test for modifier key mapping
    - **Property 19: Modifier key mapping**
    - **Validates: Requirements 3.8**
  
  - [ ]* 22.4 Write property test for simultaneous modifier and gesture requirement
    - **Property 20: Simultaneous modifier and gesture requirement**
    - **Validates: Requirements 3.9**

- [ ] 23. Implement coexistence features
  - [ ] 23.1 Add OS gesture detection heuristics
    - Detect patterns that are likely OS gestures (e.g., three-finger swipe)
    - Apply 50ms delay for potential OS gestures
    - _Requirements: 4.1, 4.3_
  
  - [ ]* 23.2 Write property test for OS gesture priority
    - **Property 16: OS gesture priority**
    - **Validates: Requirements 4.1**
  
  - [ ]* 23.3 Write property test for OS gesture delay
    - **Property 18: OS gesture recognition delay**
    - **Validates: Requirements 4.3**
  
  - [ ] 23.4 Add browser gesture override configuration
    - Implement priority setting (OS/Browser first vs Custom first)
    - Apply priority during gesture matching
    - _Requirements: 4.2, 4.4_
  
  - [ ]* 23.5 Write property test for browser gesture override
    - **Property 17: Browser gesture override configuration**
    - **Validates: Requirements 4.2, 4.4**

- [ ] 24. Implement performance optimizations
  - [ ] 24.1 Add debouncing to gesture recognition
    - Limit recognition calculations to 16ms intervals (60fps)
    - Use requestAnimationFrame for timing
    - _Requirements: 8.5_
  
  - [ ]* 24.2 Write property test for recognition rate limiting
    - **Property 30: Recognition rate limiting**
    - **Validates: Requirements 8.5**
  
  - [ ] 24.3 Optimize event processing
    - Ensure each event processes in < 5ms
    - Use passive listeners where possible
    - _Requirements: 8.2, 8.3_
  
  - [ ]* 24.4 Write property test for event processing timing
    - **Property 29: Event processing timing**
    - **Validates: Requirements 8.2**
  
  - [ ]* 24.5 Write unit test for passive listeners
    - Verify listeners are registered with { passive: true } where appropriate

- [ ] 25. Implement cross-device support
  - [ ] 25.1 Add input normalization
    - Normalize mouse, touch, and pen events to unified format
    - Handle absolute (touch) and relative (mouse) coordinates
    - _Requirements: 10.1, 10.3_
  
  - [ ]* 25.2 Write property test for input normalization
    - **Property 33: Input normalization**
    - **Validates: Requirements 10.1**
  
  - [ ]* 25.3 Write property test for cross-device consistency
    - **Property 34: Cross-device consistency**
    - **Validates: Requirements 10.2**
  
  - [ ] 25.4 Add DPI scaling
    - Detect device pixel ratio
    - Scale coordinates appropriately
    - _Requirements: 10.5_
  
  - [ ]* 25.5 Write property test for DPI scaling
    - **Property 36: DPI scaling**
    - **Validates: Requirements 10.5**
  
  - [ ]* 25.6 Write property test for finger count detection
    - **Property 35: Finger count detection**
    - **Validates: Requirements 10.4**

- [ ] 26. Implement security features
  - [ ] 26.1 Add script sanitization
    - Sanitize user-provided JavaScript to prevent XSS
    - Use Content Security Policy
    - _Requirements: 9.2_
  
  - [ ] 26.2 Add network monitoring
    - Ensure no external requests are made
    - Log any attempted external communication
    - _Requirements: 9.3_
  
  - [ ]* 26.3 Write property test for no external transmission
    - **Property 32: No external transmission**
    - **Validates: Requirements 9.3**
  
  - [ ]* 26.4 Write unit tests for security
    - Test that chrome.storage is used (not localStorage)
    - Test that only required permissions are in manifest

- [ ] 27. Implement error handling and logging
  - [ ] 27.1 Add comprehensive error logging
    - Log all errors with timestamp, category, severity, context
    - Implement ErrorLog interface from design
    - _Requirements: 11.1, 11.3_
  
  - [ ]* 27.2 Write property test for error logging
    - **Property 37: Error logging**
    - **Validates: Requirements 11.1**
  
  - [ ]* 27.3 Write property test for recognition failure logging
    - **Property 38: Recognition failure logging**
    - **Validates: Requirements 11.3**
  
  - [ ] 27.2 Add debug mode
    - Visualize pointer events in real-time
    - Show gesture matching scores
    - Display recognition statistics
    - _Requirements: 11.2, 11.4, 11.5_
  
  - [ ]* 27.3 Write unit test for statistics collection
    - Test that recognition accuracy stats are collected

- [x] 28. Create manifest.json
  - Define extension metadata (name, version, description)
  - Specify permissions: storage, activeTab
  - Specify host_permissions: <all_urls>
  - Configure content_scripts to inject into all pages
  - Configure service worker background script
  - _Requirements: 9.1, 9.4_

- [ ] 29. Implement site-specific gesture presets
  - [ ] 29.1 Add preset templates for YouTube (youtube.com)
    - Two-finger tap → Play/pause video
    - Two-finger swipe left/right → Seek backward/forward 10 seconds
    - Two-finger swipe up/down → Volume up/down
    - Detect YouTube video player and control via YouTube API
    - _Requirements: 3.6, 3.8, 5.2_
  
  - [ ] 29.2 Add preset templates for GitHub (github.com)
    - Swipe right → Navigate to next file in PR
    - Swipe left → Navigate to previous file
    - Two-finger swipe up → Scroll to top of file
    - Implement DOM navigation for GitHub's UI structure
    - _Requirements: 3.6, 3.8, 5.2_
  
  - [ ] 29.3 Add preset templates for Gmail (gmail.com)
    - Swipe right on email → Archive
    - Swipe left on email → Delete
    - Two-finger tap → Compose new email
    - Detect Gmail UI elements and trigger actions
    - _Requirements: 3.6, 3.8, 5.2_
  
  - [ ]* 29.4 Write unit tests for site-specific presets
    - Test YouTube media controls
    - Test GitHub navigation
    - Test Gmail actions

- [ ] 30. Final integration and polish
  - [ ] 30.1 Test full end-to-end flows
    - Record gesture → save → perform gesture → action executes
    - Configure site-specific gesture → test on target site (YouTube, GitHub, Gmail)
    - Test modifier key combinations (Alt + swipe, Ctrl + swipe)
    - Verify unmapped gestures allow normal browser behavior
    - Test gesture flow: detect → check mapping → execute OR allow default
  
  - [ ] 30.2 Add user documentation
    - Write README with installation instructions
    - Document gesture flow and how unmapped gestures work
    - Document modifier key solution for Chrome gesture conflicts
    - Provide example gesture configurations for YouTube, GitHub, Gmail
    - Document available actions and parameters
  
  - [ ] 30.3 Performance profiling
    - Measure memory usage (target < 50MB)
    - Measure recognition latency (target < 100ms)
    - Measure action execution time (target < 50ms)
    - Measure mapping check performance (target < 50ms)
  
  - [ ] 30.4 Browser compatibility testing
    - Test on Chrome
    - Test on Edge
    - Test with mouse, touchpad, touchscreen

- [ ] 31. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- Checkpoints ensure incremental validation throughout development
- The implementation follows a bottom-up approach: core recognition → actions → configuration → UI → polish
