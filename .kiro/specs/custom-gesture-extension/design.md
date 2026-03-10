# Design Document: Custom Gesture Extension

## Overview

The Custom Gesture Extension is a Chrome browser extension that enables users to define and execute custom gestures on web pages. The extension uses the Pointer Events API to capture touch, mouse, and pen inputs, recognizes gesture patterns through a state machine-based recognizer, and executes user-defined actions when gestures match configured patterns.

The design prioritizes coexistence with OS and browser gestures by carefully managing event propagation and using modifier keys to avoid conflicts. The extension follows a clear gesture flow:

**Gesture Flow**: 
1. User performs gesture
2. Extension detects gesture through Gesture_Recognizer
3. Extension checks if gesture (including modifier keys) is mapped to a custom action
4. **If mapped** → Execute custom action and prevent default behavior
5. **If not mapped** → Allow normal browser/site behavior (no preventDefault, no interference)

This flow ensures that default browser and site functionality remains intact for unmapped gestures, providing a non-intrusive user experience. The extension only intervenes when a gesture explicitly matches a user-configured pattern.

### Key Design Principles

1. **Non-interference**: Unmapped gestures pass through unchanged to allow normal browser/site behavior (no preventDefault unless gesture is mapped)
2. **Modifier key disambiguation**: Use Alt/Ctrl/Shift + gesture to create distinct patterns that avoid conflicts with default Chrome gestures
   - **Problem**: Default Chrome gestures (e.g., two-finger swipe left/right for back/forward navigation) still work and may conflict
   - **Solution**: Map modifier keys with gestures (e.g., Alt + swipe left for custom action, while plain swipe left remains Chrome's back navigation)
   - **Examples**: Alt + swipe left → custom action, Ctrl + swipe right → custom action
3. **Site-specific customization**: Support per-site gesture configurations with domain matching and preset templates:
   - **youtube.com** → Media control gestures (play/pause with two-finger tap, seek with swipe, volume with vertical swipe)
   - **github.com** → Navigation gestures (switch between files, repos, pull requests with directional swipes)
   - **gmail.com** → Email action gestures (archive with swipe right, delete with swipe left, compose with two-finger tap)
4. **Performance**: Minimal overhead through passive listeners and efficient pattern matching
5. **Extensibility**: Pluggable action system for easy addition of new gesture actions

## Architecture

The extension follows Chrome's Manifest V3 architecture with three main components:

```mermaid
graph TB
    subgraph "Web Page Context"
        A[Content Script] --> B[Gesture Recognizer]
        B --> C[Gesture Handler]
        A --> D[Event Interceptor]
    end
    
    subgraph "Extension Context"
        E[Service Worker] --> F[Configuration Manager]
        F --> G[Chrome Storage API]
    end
    
    subgraph "User Interface"
        H[Options Page] --> F
        I[Popup UI] --> F
    end
    
    D --> B
    C --> E
    F --> A
    
    style A fill:#e1f5ff
    style E fill:#fff4e1
    style H fill:#f0f0f0
```

### Component Responsibilities

**Content Script (Injected into web pages)**:
- Captures pointer events from the page
- Coordinates gesture recognition and action execution
- Manages visual feedback overlay
- Communicates with service worker for configuration

**Service Worker (Background context)**:
- Manages extension lifecycle
- Handles configuration persistence
- Coordinates between content scripts and UI
- Processes messages from content scripts

**Options Page / Popup UI**:
- Provides gesture configuration interface
- Handles gesture recording
- Displays gesture library and mappings

## Components and Interfaces

### 1. Event Interceptor

**Purpose**: Capture pointer events and forward them to the gesture recognizer while managing event propagation.

**Interface**:
```javascript
/**
 * @typedef {Object} ModifierState
 * @property {boolean} alt
 * @property {boolean} ctrl
 * @property {boolean} shift
 * @property {boolean} meta
 */

/**
 * EventInterceptor class
 */
class EventInterceptor {
  /**
   * Initialize event listeners on the page
   */
  initialize() {}
  
  /**
   * Start capturing pointer events
   */
  startCapture() {}
  
  /**
   * Stop capturing and clean up
   */
  stopCapture() {}
  
  /**
   * Check if a modifier key is currently pressed
   * @returns {ModifierState}
   */
  getModifierState() {}
}
```

**Implementation Details**:
- Attaches listeners to `document` for `pointerdown`, `pointermove`, `pointerup`, `pointercancel`
- Uses `{ passive: false }` option to allow `preventDefault()` when needed
- Tracks modifier key state (Alt, Ctrl, Shift, Meta) from keyboard events
- Implements the gesture flow decision logic:
  1. Detect gesture through pointer event analysis
  2. Check if gesture (including modifier state) matches any configured Custom_Gesture
  3. **If mapped**: call `preventDefault()` and execute custom action
  4. **If not mapped**: do nothing (allow normal browser/site behavior - no preventDefault, no stopPropagation)
- Implements 50ms delay before calling `preventDefault()` to allow OS gestures to take precedence
- Only calls `preventDefault()` after gesture is confirmed to be mapped to a custom action

**Modifier Key Solution for Chrome Gesture Conflicts**:
- **Challenge**: Chrome has built-in gestures (e.g., two-finger swipe left/right for back/forward navigation) that cannot be overridden directly
- **Solution**: The extension treats modifier + gesture as a completely distinct pattern
  - Plain "swipe left" → Chrome's back navigation (extension doesn't interfere)
  - "Alt + swipe left" → Custom action (extension calls preventDefault)
- **Implementation**: When checking for gesture matches, the recognizer includes modifier state as part of the pattern matching
- **User Experience**: Users can keep Chrome's default gestures while adding custom gestures with modifiers
- **Configuration UI**: When users try to map a gesture that conflicts with Chrome defaults, the UI suggests adding a modifier key

### 2. Gesture Recognizer

**Purpose**: Analyze pointer event sequences and identify matching gesture patterns.

**Interface**:
```typescript
interface GestureRecognizer {
  // Process a pointer event and update recognition state
  processEvent(event: PointerEventData): RecognitionResult;
  
  // Reset recognition state
  reset(): void;
  
  // Load gesture patterns from configuration
  loadPatterns(patterns: GesturePattern[]): void;
}

interface PointerEventData {
  type: 'down' | 'move' | 'up' | 'cancel';
  pointerId: number;
  x: number;
  y: number;
  timestamp: number;
  pressure?: number;
  modifiers: ModifierState;
}

interface RecognitionResult {
  status: 'in_progress' | 'matched' | 'no_match' | 'ambiguous';
  matchedGesture?: GesturePattern;
  confidence: number;
}

interface GesturePattern {
  id: string;
  name: string;
  type: 'swipe' | 'pinch' | 'rotate' | 'tap' | 'custom';
  fingerCount: number;
  modifiers: ModifierState; // Modifier keys create distinct gesture patterns
  parameters: GestureParameters;
  sitePattern?: string; // Domain pattern (e.g., "*.youtube.com", "github.com")
}

interface GestureParameters {
  // For swipe gestures
  direction?: 'left' | 'right' | 'up' | 'down';
  minDistance?: number;
  maxDuration?: number;
  
  // For pinch gestures
  minScale?: number;
  maxScale?: number;
  
  // For rotate gestures
  minAngle?: number;
  
  // For tap gestures
  maxMovement?: number;
  maxDuration?: number;
  
  // For custom gestures
  pathData?: PathPoint[];
}

interface PathPoint {
  x: number;
  y: number;
  timestamp: number;
}
```

**Implementation Strategy**:

The recognizer uses a **state machine** approach with pattern matching:

1. **State Tracking**: Maintains active pointers and their trajectories
2. **Feature Extraction**: Calculates velocity, direction, distance, angle from pointer data
3. **Pattern Matching**: Compares extracted features against configured patterns
4. **Confidence Scoring**: Assigns confidence scores to potential matches
5. **Disambiguation**: Waits for distinguishing features when multiple patterns are possible

**Pattern Matching Algorithm**:
- **Modifier Key Handling**: Treat gestures with different modifier states as completely distinct patterns (e.g., "swipe left" vs "Alt + swipe left" are different gestures)
- **Swipe**: Check finger count, calculate displacement vector, verify direction and minimum distance
- **Pinch**: Track two-finger distance changes, calculate scale factor
- **Rotate**: Track two-finger angle changes, calculate rotation angle
- **Tap**: Verify minimal movement and quick up event
- **Custom**: Use Dynamic Time Warping (DTW) algorithm to match recorded path
- **Site Matching**: When checking for gesture matches, filter patterns by current page URL against sitePattern (if specified)

**Performance Optimizations**:
- Debounce pattern matching to 16ms (60fps)
- Use spatial hashing for efficient path matching
- Early rejection of impossible patterns based on finger count

### 3. Gesture Handler

**Purpose**: Execute actions when gestures are recognized.

**Interface**:
```typescript
interface GestureHandler {
  // Execute the action mapped to a gesture
  executeAction(gesture: GesturePattern, context: ExecutionContext): Promise<ActionResult>;
  
  // Register a new action type
  registerAction(actionType: string, handler: ActionHandler): void;
}

interface ExecutionContext {
  targetElement: HTMLElement;
  pageUrl: string;
  gestureData: RecognitionResult;
}

interface ActionResult {
  success: boolean;
  error?: string;
}

type ActionHandler = (params: ActionParameters, context: ExecutionContext) => Promise<ActionResult>;

interface ActionParameters {
  type: 'navigate' | 'scroll' | 'tab' | 'script' | 'clipboard' | 'media';
  // Type-specific parameters
  [key: string]: any;
}
```

**Built-in Actions**:

1. **Navigate**: Navigate to URL or go back/forward
   ```typescript
   { type: 'navigate', direction: 'back' | 'forward' | 'url', url?: string }
   ```

2. **Scroll**: Scroll page or element
   ```typescript
   { type: 'scroll', direction: 'up' | 'down' | 'left' | 'right', distance: number }
   ```

3. **Tab Management**: Create, close, switch tabs
   ```typescript
   { type: 'tab', action: 'new' | 'close' | 'next' | 'prev' }
   ```

4. **Custom Script**: Execute JavaScript in page context
   ```typescript
   { type: 'script', code: string }
   ```

5. **Clipboard**: Copy/paste operations
   ```typescript
   { type: 'clipboard', action: 'copy' | 'paste', selector?: string }
   ```

6. **Media Control**: Play/pause, seek, volume (site-specific for YouTube, etc.)
   ```typescript
   { type: 'media', action: 'play' | 'pause' | 'seek' | 'volume', value?: number }
   ```
   Example site-specific usage:
   - youtube.com: Two-finger swipe up/down for volume, left/right for seek
   - Any video site: Pinch to toggle fullscreen

**Site-Specific Action Examples**:

The extension provides preset gesture templates for popular sites:

- **youtube.com**: 
  - Two-finger tap → Play/pause video
  - Two-finger swipe left/right → Seek backward/forward 10 seconds
  - Two-finger swipe up/down → Volume up/down
  - Pinch → Toggle fullscreen
  
- **github.com**: 
  - Swipe right → Navigate to next file in PR
  - Swipe left → Navigate to previous file
  - Two-finger swipe up → Scroll to top of file
  - Three-finger tap → Toggle file tree
  
- **gmail.com**: 
  - Swipe right on email → Archive
  - Swipe left on email → Delete
  - Two-finger tap → Compose new email
  - Swipe down → Refresh inbox

These are provided as templates that users can customize or use as-is.

**Security Considerations**:
- Sanitize all user-provided script code to prevent XSS
- Use Content Security Policy to restrict script execution
- Validate action parameters before execution
- Limit script execution to user-initiated gestures only

### 4. Configuration Manager

**Purpose**: Manage gesture configurations and persist them to storage.

**Interface**:
```typescript
interface ConfigurationManager {
  // Load configuration from storage
  loadConfiguration(): Promise<Configuration>;
  
  // Save configuration to storage
  saveConfiguration(config: Configuration): Promise<void>;
  
  // Get gestures for a specific site (filters by URL matching sitePattern)
  getGesturesForSite(url: string): GesturePattern[];
  
  // Add or update a gesture
  setGesture(gesture: GesturePattern): Promise<void>;
  
  // Remove a gesture
  removeGesture(gestureId: string): Promise<void>;
}

interface Configuration {
  version: string;
  globalGestures: GesturePattern[];
  siteSpecificGestures: SiteGestureMap;
  settings: ExtensionSettings;
}

interface SiteGestureMap {
  [sitePattern: string]: GesturePattern[]; // e.g., "youtube.com": [media gestures], "github.com": [nav gestures]
}

interface ExtensionSettings {
  enabled: boolean;
  visualFeedback: boolean;
  gesturePriority: 'os_first' | 'custom_first';
  recognitionDelay: number; // milliseconds
  debugMode: boolean;
}
```

**Storage Strategy**:
- Use `chrome.storage.sync` for gesture configurations (syncs across devices)
- Use `chrome.storage.local` for temporary state and debug logs
- Implement versioning for configuration schema migration
- Maximum storage: 100KB for sync storage (Chrome limit)

### 5. Visual Feedback Overlay

**Purpose**: Provide visual feedback during gesture recognition.

**Interface**:
```typescript
interface VisualFeedback {
  // Show gesture path as user performs it
  showGesturePath(points: PathPoint[]): void;
  
  // Show success feedback
  showSuccess(gesture: GesturePattern): void;
  
  // Show failure feedback
  showFailure(): void;
  
  // Clear all feedback
  clear(): void;
  
  // Enable/disable feedback
  setEnabled(enabled: boolean): void;
}
```

**Implementation**:
- Inject a canvas overlay with `pointer-events: none` to avoid interfering with page
- Use `requestAnimationFrame` for smooth rendering
- Fade out feedback after 500ms
- Use color coding: blue for in-progress, green for success, red for failure

## Data Models

### Gesture Storage Schema

```typescript
// Stored in chrome.storage.sync
interface StoredConfiguration {
  version: "1.0";
  gestures: StoredGesture[];
  settings: ExtensionSettings;
}

interface StoredGesture {
  id: string;
  name: string;
  type: string;
  fingerCount: number;
  modifiers: {
    alt: boolean;
    ctrl: boolean;
    shift: boolean;
    meta: boolean;
  };
  parameters: Record<string, any>;
  action: {
    type: string;
    parameters: Record<string, any>;
  };
  sitePattern?: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}
```

### Runtime State

```typescript
// Maintained in content script memory
interface RuntimeState {
  activePointers: Map<number, PointerTrack>;
  recognitionState: RecognitionState;
  currentConfiguration: Configuration;
  modifierState: ModifierState;
}

interface PointerTrack {
  pointerId: number;
  startTime: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  path: PathPoint[];
  velocity: { x: number; y: number };
}

interface RecognitionState {
  status: 'idle' | 'recognizing' | 'matched' | 'executing';
  candidateGestures: GesturePattern[];
  confidenceScores: Map<string, number>;
  startTime: number;
}
```

### Message Protocol

Communication between content script and service worker:

```typescript
// Content Script → Service Worker
type ContentMessage =
  | { type: 'GET_CONFIG'; url: string }
  | { type: 'GESTURE_EXECUTED'; gestureId: string; success: boolean }
  | { type: 'LOG_DEBUG'; data: any };

// Service Worker → Content Script
type ServiceWorkerMessage =
  | { type: 'CONFIG_UPDATE'; config: Configuration }
  | { type: 'RELOAD_CONFIG' }
  | { type: 'TOGGLE_ENABLED'; enabled: boolean };
```


## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Recognition Properties

Property 1: Recognition timing
*For any* gesture that matches a configured pattern, the Gesture_Recognizer should identify it within 100ms of the gesture completion event
**Validates: Requirements 1.1**

Property 2: Disambiguation delay
*For any* pair of gestures with similar initial movements but different endings, the Gesture_Recognizer should not commit to a match until distinguishing characteristics are observed
**Validates: Requirements 1.2**

Property 3: No false positives
*For any* ambiguous or incomplete gesture sequence, the Gesture_Recognizer should not trigger any action
**Validates: Requirements 1.3**

Property 4: Multi-touch support
*For any* gesture using 1 to 5 simultaneous touch points, the Gesture_Recognizer should correctly detect and process all touch points
**Validates: Requirements 1.4**

Property 5: Feature tracking
*For any* pointer event sequence, the Gesture_Recognizer should correctly calculate velocity, direction, and distance metrics
**Validates: Requirements 1.5**

Property 6: Modifier key distinction
*For any* gesture pattern, performing it with a modifier key (Alt/Ctrl/Shift) should produce a different recognition result than performing it without the modifier
**Validates: Requirements 1.6**

### Flow and Behavior Properties

Property 7: Gesture detection initiates flow
*For any* user-performed gesture, the Extension should detect it through the Gesture_Recognizer before checking mappings
**Validates: Requirements 2.1**

Property 8: Mapping check before action
*For any* detected gesture, the Extension should check if the gesture (including modifier state) is mapped to a Custom_Gesture before executing any action or preventing default behavior
**Validates: Requirements 2.2**

Property 9: Mapped gesture execution
*For any* gesture that is mapped to a Custom_Gesture, the Extension should execute the associated custom action and prevent default behavior
**Validates: Requirements 2.3**

Property 10: Default behavior preservation
*For any* gesture that is not mapped to a Custom_Gesture, the Extension should not call preventDefault or stopPropagation on the pointer events, allowing normal browser and site behavior
**Validates: Requirements 2.4**

Property 11: Event propagation for unmapped gestures
*For any* unmapped gesture, pointer events should propagate normally through the DOM without interference from the Extension
**Validates: Requirements 2.5**

Property 12: Mapping check performance
*For any* gesture, the gesture mapping check should complete within 50ms
**Validates: Requirements 2.6**

Property 13: Site-specific priority
*For any* gesture that matches both a site-specific and global configuration, the Extension should execute the site-specific configuration
**Validates: Requirements 2.7**

### Configuration Properties

Property 14: Action validation
*For any* action being mapped to a gesture, the Extension should validate that the action is executable in the browser context and reject invalid actions
**Validates: Requirements 3.2**

Property 15: Configuration persistence round-trip
*For any* gesture configuration, saving it to storage and then loading it should produce an equivalent configuration
**Validates: Requirements 3.3**

Property 16: Global and site-specific storage
*For any* gesture, the Extension should correctly store and retrieve it whether it's configured as global or site-specific
**Validates: Requirements 3.4**

Property 17: Live configuration updates
*For any* configuration change, the Extension should reflect the change immediately without requiring a page reload
**Validates: Requirements 3.5**

Property 18: Site pattern domain matching
*For any* site-specific gesture with a sitePattern, the Extension should only activate it when the current page URL's domain matches the pattern
**Validates: Requirements 3.6, 3.7**

Property 19: Modifier key mapping
*For any* gesture configuration with a Modifier_Key specified, the Extension should store and recognize the modifier as part of the gesture pattern
**Validates: Requirements 3.8**

Property 20: Simultaneous modifier and gesture requirement
*For any* gesture configured with a Modifier_Key, the Extension should only trigger the action when both the gesture and the modifier key are active at the same time
**Validates: Requirements 3.9**

### Coexistence Properties

Property 21: OS gesture priority
*For any* gesture that could match both a custom gesture and an OS gesture pattern, the Extension should allow the OS gesture to execute by not preventing event propagation
**Validates: Requirements 4.1**

Property 22: Browser gesture override configuration
*For any* gesture that could match both a custom gesture and a browser gesture, the Extension should respect the configured priority setting (OS/Browser first vs Custom first)
**Validates: Requirements 4.2, 4.4**

Property 23: OS gesture recognition delay
*For any* gesture that could be an OS gesture, the Extension should delay recognition by at most 50ms
**Validates: Requirements 4.3**

Property 24: Confirmed match before preventDefault
*For any* custom gesture that requires stopping event propagation, the Extension should only call preventDefault after confirming the gesture match
**Validates: Requirements 4.5**

Property 25: Modifier key conflict avoidance
*For any* gesture that conflicts with a default Chrome gesture, using a Modifier_Key combination should create a distinct pattern that doesn't conflict
**Validates: Requirements 4.6**

Property 26: Modifier creates distinct pattern
*For any* gesture pattern, the same gesture with and without a Modifier_Key should be treated as completely separate gestures by the recognition system
**Validates: Requirements 4.7**

### Action Execution Properties

Property 27: Action execution timing
*For any* recognized gesture, the Gesture_Handler should execute the mapped action within 50ms of recognition
**Validates: Requirements 5.1**

Property 28: Action failure logging
*For any* action that fails to execute, the Extension should log an error with details about the failure
**Validates: Requirements 5.3**

Property 29: Action parameter passing
*For any* action with parameters, the Extension should correctly pass the parameters to the action handler and use them during execution
**Validates: Requirements 5.4**

### Visual Feedback Properties

Property 30: Overlay non-interference
*For any* visual feedback overlay displayed, it should have pointer-events: none to ensure it doesn't block user interactions with page content
**Validates: Requirements 6.5**

### Recording Properties

Property 31: Complete event capture
*For any* pointer event sequence during recording mode, all events should be captured in the recorded gesture data
**Validates: Requirements 7.1**

Property 32: Gesture normalization
*For any* recorded gesture, the captured data should be normalized (scaled and centered) for consistent recognition
**Validates: Requirements 7.2**

Property 33: Conflict detection
*For any* newly recorded gesture, if it is too similar to an existing gesture (similarity score > 0.9), the Extension should warn about potential conflicts
**Validates: Requirements 7.4**

Property 34: Sensitivity affects recognition
*For any* gesture with adjusted sensitivity settings, the recognition threshold should reflect the configured sensitivity value
**Validates: Requirements 7.5**

Property 35: Modifier capture in recording
*For any* gesture recorded with a modifier key held, the recorded pattern should include the modifier state
**Validates: Requirements 7.6**

### Performance Properties

Property 36: Event processing timing
*For any* pointer event, the Extension should complete processing in less than 5ms to avoid blocking the main thread
**Validates: Requirements 8.2**

Property 37: Recognition rate limiting
*For any* sequence of pointer events, gesture recognition calculations should not run more frequently than once every 16ms (60fps)
**Validates: Requirements 8.5**

### Security Properties

Property 38: Script sanitization
*For any* custom JavaScript action, the Extension should sanitize the user-provided code to prevent code injection attacks
**Validates: Requirements 9.2**

Property 39: No external transmission
*For any* gesture data or browsing information, the Extension should not transmit it to external servers
**Validates: Requirements 9.3**

### Cross-Device Properties

Property 40: Input normalization
*For any* pointer event from mouse, touch, or pen input, the Extension should normalize it into a unified internal format
**Validates: Requirements 10.1**

Property 41: Cross-device consistency
*For any* gesture pattern, performing it with different input devices (mouse, touch, pen) should produce the same recognition result
**Validates: Requirements 10.2**

Property 42: Finger count detection
*For any* multi-touch gesture, the Extension should accurately detect the number of simultaneous touch points
**Validates: Requirements 10.4**

Property 43: DPI scaling
*For any* gesture on a high-DPI display, the Extension should correctly scale coordinates to account for device pixel ratio
**Validates: Requirements 10.5**

### Error Handling Properties

Property 44: Error logging
*For any* error encountered during Extension operation, detailed error information should be logged to the console
**Validates: Requirements 11.1**

Property 45: Recognition failure logging
*For any* gesture that fails to match any pattern, the Extension should log an explanation of why recognition failed
**Validates: Requirements 11.3**

## Error Handling

### Error Categories

1. **Recognition Errors**
   - Ambiguous gestures: Log candidates and confidence scores
   - Timeout: Gesture took too long to complete
   - Invalid input: Unexpected pointer event sequence

2. **Action Execution Errors**
   - Permission denied: Action requires permission not granted
   - Invalid target: Target element no longer exists
   - Script error: Custom JavaScript failed to execute

3. **Configuration Errors**
   - Invalid pattern: Gesture pattern cannot be parsed
   - Storage error: Failed to read/write to chrome.storage
   - Conflict: Multiple gestures match the same pattern

### Error Recovery Strategies

- **Graceful degradation**: If recognition fails, allow default browser behavior
- **Retry logic**: For transient storage errors, retry up to 3 times with exponential backoff
- **User notification**: For critical errors, show non-intrusive notification
- **Debug mode**: Provide detailed logging when debug mode is enabled

### Error Logging Format

```typescript
interface ErrorLog {
  timestamp: number;
  category: 'recognition' | 'action' | 'configuration' | 'system';
  severity: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  context: {
    url?: string;
    gestureId?: string;
    actionType?: string;
    [key: string]: any;
  };
  stack?: string;
}
```

## Testing Strategy

### Dual Testing Approach

The extension will use both unit tests and property-based tests for comprehensive coverage:

- **Unit tests**: Verify specific examples, edge cases, and error conditions
- **Property tests**: Verify universal properties across all inputs

Both approaches are complementary and necessary. Unit tests catch concrete bugs in specific scenarios, while property tests verify general correctness across a wide range of inputs.

### Property-Based Testing

We will use **fast-check** (JavaScript/TypeScript property-based testing library) to implement property tests.

**Configuration**:
- Minimum 100 iterations per property test (due to randomization)
- Each test tagged with: **Feature: custom-gesture-extension, Property {number}: {property_text}**
- Each correctness property MUST be implemented by a SINGLE property-based test

**Example Property Test**:
```javascript
// Feature: custom-gesture-extension, Property 12: Configuration persistence round-trip
it('should preserve configuration through save/load cycle', () => {
  fc.assert(
    fc.property(
      gestureConfigurationArbitrary(),
      async (config) => {
        await configManager.saveConfiguration(config);
        const loaded = await configManager.loadConfiguration();
        expect(loaded).toEqual(config);
      }
    ),
    { numRuns: 100 }
  );
});
```

**Generators (Arbitraries)**:
- `gestureConfigurationArbitrary()`: Generate random valid configurations
- `pointerEventSequenceArbitrary()`: Generate random pointer event sequences
- `gesturePatternArbitrary()`: Generate random gesture patterns
- `modifierStateArbitrary()`: Generate random modifier key combinations

### Unit Testing

Unit tests will focus on:
- Specific action types (navigate, scroll, tab, script, clipboard, media)
- Edge cases (empty gestures, single-point gestures, maximum touch points)
- Error conditions (invalid actions, storage failures, permission denials)
- Integration points (content script ↔ service worker communication)

**Test Framework**: Jest with Chrome extension testing utilities

**Example Unit Test**:
```javascript
describe('Action Execution', () => {
  it('should execute navigate back action', async () => {
    const action = { type: 'navigate', direction: 'back' };
    const result = await gestureHandler.executeAction(
      mockGesture,
      mockContext
    );
    expect(result.success).toBe(true);
    expect(window.history.back).toHaveBeenCalled();
  });
});
```

### Integration Testing

- Test full gesture flow: event capture → recognition → action execution
- Test configuration sync between service worker and content scripts
- Test visual feedback rendering
- Test gesture recording and playback

### Performance Testing

- Measure recognition latency (should be < 100ms)
- Measure action execution time (should be < 50ms)
- Measure memory usage (should be < 50MB)
- Measure event processing time (should be < 5ms per event)

### Security Testing

- Test script sanitization with malicious inputs
- Verify no external network requests are made
- Test permission boundaries
- Verify secure storage usage

### Browser Compatibility Testing

- Test on Chrome (primary target)
- Test on Chromium-based browsers (Edge, Brave)
- Test with different input devices (mouse, touchpad, touchscreen, pen)
- Test on different DPI displays

## Implementation Notes

### Technology Stack

- **Language**: JavaScript (ES6+)
- **Build Tool**: Webpack
- **Testing**: Jest + fast-check
- **Manifest Version**: V3
- **Target Browser**: Chrome 88+

### Required Chrome Permissions

```json
{
  "permissions": [
    "storage",
    "activeTab"
  ],
  "host_permissions": [
    "<all_urls>"
  ]
}
```

### File Structure

```
extension/
├── manifest.json
├── src/
│   ├── content/
│   │   ├── content-script.js
│   │   ├── event-interceptor.js
│   │   ├── gesture-recognizer.js
│   │   ├── gesture-handler.js
│   │   └── visual-feedback.js
│   ├── background/
│   │   ├── service-worker.js
│   │   └── configuration-manager.js
│   ├── ui/
│   │   ├── options.html
│   │   ├── options.js
│   │   ├── popup.html
│   │   └── popup.js
│   └── shared/
│       ├── types.js
│       ├── constants.js
│       └── utils.js
├── tests/
│   ├── unit/
│   ├── property/
│   └── integration/
└── package.json
```

### Development Phases

1. **Phase 1**: Core gesture recognition (swipe, tap)
2. **Phase 2**: Action execution system
3. **Phase 3**: Configuration UI and storage
4. **Phase 4**: Advanced gestures (pinch, rotate, custom)
5. **Phase 5**: Visual feedback and debugging tools
6. **Phase 6**: Performance optimization and polish
