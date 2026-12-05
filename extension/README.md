# App Tower - Chrome Extension (Manifest V3)

A Chrome extension replicating the Microsoft Edge "App Tower" docked sidebar with 1-click borderless Google Keep and Google Messages companion windows (zero iframes, zero 403 errors), customizable URLs, and Mobile vs. Desktop viewport options.

## Key Features

1. **Manifest V3 Architecture**:
   - Modern service worker (`background.js`) managing companion windows via `chrome.windows.create({ type: 'popup' })`.
   - Bypasses all `X-Frame-Options` and `Content-Security-Policy: frame-ancestors` restrictions by opening real native browser windows rather than blocked iframes.

2. **Universal Floating Rail (Leaves Host Page DOM Completely Untouched)**:
   - The sidebar rail floats smoothly over the right edge inside an isolated Shadow DOM container.
   - **Zero Host DOM Manipulation**: No margin manipulation on `html` or `body`, no CSS rule injection into the host page, and no MutationObservers interfering with website elements.
   - Works with 100% reliability across all websites, complex SPAs, drawers, and fixed sidebars (Outlook Web, Jira, GitHub, Google Docs, Canva, etc.) with zero layout shifts or reflow glitches.

3. **Default Collapsed Mode, Edge Pull-Tab & Toolbar Toggle**:
   - **Collapsed by Default**: The sidebar dock defaults to **collapsed** on new websites and browser tabs. Pages remain 100% natural and full-width until you choose to reveal your apps.
   - **Discreet Edge Pull-Tab**: A sleek, slim floating tab rests on the right edge when collapsed. One click expands the rail smoothly!
   - **Tab-Specific Independence (`sessionStorage`)**: Clicking the toolbar extension icon or edge tab toggles the rail **only for that active tab**. Other browser tabs remain untouched.

4. **Official 3D App Tower Icon**:
   - Features a clean, tactile isometric 3-cube stack (Amber Star, Purple Pin, Cyan Apps) representing the docked companion applications.
   - Bundled at 16x16, 48x48, and 128x128 sizes for pixel-perfect browser toolbar and extensions menu rendering.

5. **Hardware-Accelerated Floating Aesthetics**:
   - Sleek acrylic background with subtle dark drop shadow and border.
   - High z-index (`2147483645`) ensuring clean overlay on demand, and `pointer-events: none` when collapsed so page content is completely clickable right to the edge of the monitor.

6. **Configurable Apps (+ Button to Add, Right-Click to Edit, Drag to Re-Order)**:
   - **Drag & Drop Re-Ordering**: Click and drag any icon in the sidebar rail up or down to instantly re-arrange your apps; the order is saved automatically.
   - Starts directly with your apps (top logo removed).
   - Bottom `+` (Plus) button lets you add any web app or bookmark with a custom URL.
   - Google Keep and Google Messages are part of this unified configurable system.
   - Right-click context menu on any app icon provides:
     - **Edit App & URL...**: Opens the configuration modal prefilled with current Name, URL, and Viewport mode.
     - **Reset size & location**: Reverts the companion window to default geometry.
     - **Remove from dock**: Deletes custom apps from your sidebar rail.

7. **Mobile vs. Desktop User-Agent Switching**:
   - In both the Add and Edit pop-up modals, a slider switch lets you choose between:
     - 🖥️ **Desktop Layout**: Standard desktop User-Agent string. The website serves its desktop web application.
     - 📱 **Mobile Layout**: Emulates a real smartphone User-Agent (`Linux; Android 14; Pixel 8 ... Mobile Safari`) and `Sec-CH-UA-Mobile: ?1` via Chrome's `declarativeNetRequest`.
     - When toggled, the open companion window immediately reloads so the website detects the phone User-Agent and switches to its mobile interface!

8. **Per-App Window Sizing & Location Persistence**:
   - Drag or resize any app window; its exact coordinates (`left`, `top`, `width`, `height`) are saved per-app to `chrome.storage.local`.
   - Clicking "Save App" in the Edit modal reloads the app window to switch layouts while strictly preserving its custom size and location.
   - Right-click "Reset size & location" returns that app's window back to default geometry next to the dock.

9. **Sidebar Excluded from Companion Windows**:
   - App windows opened from sidebar icons do not inject the dock rail into themselves, keeping companion windows completely clean and distraction-free.

10. **Smart "Save App" Change Detection**:
   - The "Save App" button only activates if genuine modifications were made compared to the currently saved settings (e.g. toggling mobile and toggling back resets to inactive).

11. **New Tab Page with Custom ZIP Code for Weather & Clock**:
   - Optional companion new tab page with search engine choices, wallpapers, and draggable Live Clock and Live Weather cards.
   - **Custom ZIP Code Support**: Set a custom US ZIP code or postal code in settings (or by clicking the location badge on either applet) to ensure accurate local weather forecasts and clock timezone, overcoming inaccurate IP geolocation. Easily switch back to Auto IP anytime with one click.

12. **Persistent Clock & Weather Widget Positioning**:
   - Drag the Live Clock and Live Weather widgets anywhere on the New Tab page.
   - Exact `(x, y)` coordinates are immediately saved and remembered across page reloads, browser restarts, and new tabs without flickering or snapping back to defaults.
   - Includes a one-click "Reset Positions" option in the New Tab Settings modal to instantly restore default layout.

13. **Centered Grid Snapping (Resolution & Aspect Ratio Independent)**:
   - Widgets snap cleanly to a 20px grid centered on the page, with a subtle tactile grid overlay and center crosshair that activates during dragging.
   - Coordinates are anchored relative to the center of the viewport `(centerX, centerY)`, ensuring widgets remain perfectly positioned and balanced regardless of window size, aspect ratio, or monitor resolution (ultra-wide, standard, laptop, or split-screen).
   - Can be toggled on/off in the New Tab Settings modal with one click.

14. **Excluded Domains & Pages**:
   - Exclude specific domains (e.g. `github.com`), exact pages (`site.com/path`), or wildcard subpaths (`site.com/docs/*`) from the Sidebar & Tab Settings modal, New Tab Settings, or by right-clicking any app icon (`Hide on <domain>`).
   - Excluded pages leave the host DOM completely untouched (neither the rail nor the edge pull-tab is mounted). Clicking the extension toolbar icon on an excluded page displays a temporary floating pill with a one-click **Restore Here** button.

15. **Export & Import Apps Backup**:
   - Export your sidebar apps list, view modes, cached favicons, and site exclusion rules as a portable `.json` file or copy the JSON directly to your clipboard from either **Sidebar & Tab Settings** or **New Tab Settings**.
   - Import from a saved `.json` file or paste JSON directly on another computer (defaults to safe non-duplicate merge, with an optional **Replace existing apps** toggle).

## Note on Restricted Chrome Pages

Google Chrome has a built-in security policy that **strictly prevents all extensions from injecting content scripts into certain internal and Google pages**:
- `https://chromewebstore.google.com/` (Chrome Web Store)
- `chrome://*` (e.g., `chrome://extensions`, `chrome://settings`, `chrome://newtab`)

This is a native browser security restriction enforced by Google so extensions cannot tamper with the Web Store or install software without user interaction. The sidebar dock works on all standard web pages (e.g., Wikipedia, Google, GitHub, YouTube, Reddit, News, etc.).

## Installation in Chrome

1. Download the ZIP file using the button in the web app or grab the `/extension` directory.
2. In Google Chrome, navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in top-right corner).
4. Click **Load unpacked** and select the `extension` directory.
5. Click the extension puzzle icon in Chrome and pin **App Tower Sidebar** to your toolbar.
6. Open any webpage (e.g. `https://en.wikipedia.org`):
   - Click the toolbar extension icon to toggle the dock open/closed.
   - Click Keep or Messages to launch a floating companion window.
   - Click the `+` button at the bottom of the dock to add your own apps.
   - Right-click any icon to Edit its URL/mode or Reset its window geometry!
