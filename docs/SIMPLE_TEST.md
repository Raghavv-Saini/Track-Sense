# Simple Test

## Step 1: Reload Extension
1. Go to `chrome://extensions/`
2. Find "Custom Gesture Extension"
3. Click the **reload** button (circular arrow)
4. Make sure it's **enabled** (toggle is blue/ON)

## Step 2: Check Service Worker
1. On chrome://extensions/, click "Inspect views: service worker"
2. Look at the console
3. You should see: `[ServiceWorker] Configuration loaded`
4. If you see errors, copy them

## Step 3: Open Test Page
1. Open `docs/test-page.html` in Chrome (or any webpage)
2. Press F12 to open DevTools
3. Go to Console tab
4. Look for logs starting with `[GestureExtension]`

## Step 4: What You Should See

If working:
```
[GestureExtension] Script loaded, waiting for DOM...
[GestureExtension] DOM already loaded, initializing immediately...
[GestureExtension] Initializing...
[GestureExtension] Loaded configuration: {gestureCount: 0, enabled: true}
[GestureExtension] Initialized successfully
```

If NOT working:
- No logs at all = content script not injecting
- Error messages = something is broken

## Step 5: If No Logs

Run this in the console:
```javascript
// Check if content script loaded
console.log('Content scripts:', chrome.runtime.getManifest().content_scripts);
```

## Step 6: Force Inject (Debug Only)

If content script isn't loading, try manually:
1. Go to chrome://extensions/
2. Click "Details" on the extension
3. Scroll to "Inspect views"
4. If you don't see content script listed, it's not injecting

## Common Issue: File Protocol

If testing with `file:///` URLs:
1. Go to chrome://extensions/
2. Click "Details" on extension
3. Enable "Allow access to file URLs"
4. Reload the page

## Next Steps

Once you see the initialization logs:
1. Hold Alt key
2. Click and drag mouse
3. Should see blue trail
4. Should see pointer event logs
