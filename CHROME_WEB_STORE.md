# Chrome Web Store Publishing Kit — App Tower Sidebar

Everything in this file is ready to copy and paste into the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

---

## 1. Where to Get the ZIP to Upload

Every push to `main` (with a bumped `version` in `package.json`) automatically runs `.github/workflows/build-extensions.yml` and generates **`app-tower-chrome.zip`**:

- **GitHub Releases**: Open your repository's **Releases** page → download **`app-tower-chrome.zip`** from the latest `vX.Y.Z` release.
- **Or GitHub Actions Artifacts**: Open the latest **Build App Tower Extensions** run → download **`app-tower-chrome-extension`**.
- **Important**: Always bump `"version"` in `package.json` before pushing a new release—Chrome Web Store rejects uploads whose version number is not strictly higher than the previous upload.

---

## 2. Store Listing Copy

- **Extension Name**: `App Tower Sidebar`
- **Category**: `Productivity` (or `Workflow & Planning`)
- **Language**: `English`
- **Summary (≤ 132 chars)** *(auto-populated from `manifest.json`)*:
  > Floating sidebar rail for companion web apps with mobile/desktop view switching, site exclusions, backup, and custom New Tab.

### Detailed Description (Copy & Paste)
```text
App Tower Sidebar adds a sleek, unobtrusive floating rail to the right edge of your browser so you can open your favorite web apps in frameless companion windows without losing focus on your current tab.

KEY FEATURES
• Universal Floating Rail: Runs inside an isolated Shadow DOM container that leaves every webpage's layout completely untouched—zero page shifts, zero CSS conflicts.
• Collapsed by Default: Stays tucked away as a discreet, vertically draggable edge pull-tab until you expand it. Collapse state is tracked independently per tab.
• Dynamic Size & Position: The floating rail automatically grows or shrinks to fit your icons and slides smoothly up or down along the edge.
• Frameless Companion Windows: Launches web apps in clean popup windows adjacent to the rail, remembering each app's exact custom size and screen position.
• Desktop vs. Mobile Layout Switching: Toggle any app between Desktop and Mobile User-Agent modes so sites serve their compact mobile interface when you want a slim side companion.
• Drag-and-Drop Reordering & Customization: Add any web app, drag icons to reorder, and customize sidebar width and background color.
• Excluded Domains & Pages: Hide the rail and edge pull-tab on specific domains, exact pages, or wildcard paths—with one-click restore anytime from the toolbar icon.
• Export & Import Apps Backup: Export your apps list and exclusions as a portable JSON file (or copy to clipboard) to quickly reinstall or set up on another computer.
• Customizable New Tab Page: Features search provider selection, optional wallpapers, and draggable Live Clock and Live Weather widgets with centered grid snapping and custom ZIP code override.

PRIVACY FIRST
All apps, window positions, exclusions, and preferences are stored locally in your browser. App Tower Sidebar operates no backend servers, tracks zero browsing history, and never sells or shares your data.
```

---

## 3. Privacy Practices Tab (Copy & Paste)

### Single Purpose Description
> Provides a floating sidebar rail for launching user-configured web apps in companion windows, paired with a customizable New Tab page.

### Permission Justifications

- **`storage`**:
  > Stores user-configured sidebar apps, per-app companion window coordinates, sidebar width/color/position, site exclusion rules, and New Tab widget/search preferences locally in `chrome.storage.local`.

- **`tabs`**:
  > Tracks, focuses, and reloads open companion app windows when the user clicks a sidebar icon or switches an app between Mobile and Desktop mode, and updates cached favicons across open tabs.

- **`declarativeNetRequest`**:
  > Applies tab-scoped session rules (`updateSessionRules`) solely to companion app windows opened by the user so websites receive a Mobile or Desktop User-Agent and Client Hints header according to the user's chosen view mode for that app.

- **`scripting`**:
  > Runs a lightweight `navigator.userAgent` / `userAgentData` override inside companion app windows created by the user so client-side device checks match the active Mobile or Desktop view mode.

- **`favicon`**:
  > Displays authentic site favicons via Chrome's built-in `_favicon` endpoint for web apps added to the sidebar.

- **Host permissions (`<all_urls>`)**:
  > Injects the isolated Shadow DOM floating sidebar rail on non-excluded webpages, fetches favicons for any website URL the user chooses to add, and applies Mobile/Desktop User-Agent session rules to user-configured companion windows.

- **Remote Code**:
  > Select **No, I am not using Remote code**. All JavaScript is bundled directly inside the extension package.

- **Privacy Policy URL**:
  > Link to your public `PRIVACY.md` in GitHub, e.g.:
  > `https://github.com/<your-username>/<your-repo>/blob/main/PRIVACY.md`

- **Data Usage Disclosures**:
  - Check **Location** only if disclosing the optional New Tab Auto IP / ZIP lookup (note that it is fetched transiently on-device from public weather/geolocation APIs solely to show local time and weather, and is never collected or stored on developer servers).
  - Certify all three **Limited Use** declarations.

---

## 4. Store Assets Checklist (Ready to Upload in `/store-assets/`)

All image assets are pre-sized to exact Chrome Web Store pixel requirements (24-bit RGB PNG with no alpha channel for screenshots and promo tiles):

- [x] **Store Icon (`128×128` PNG)**: `store-assets/store-icon-128x128.png`
- [x] **Screenshots (`1280×800`, 24-bit RGB PNG)**:
  1. `store-assets/screenshot-1-newtab-widgets-1280x800.png` — Custom New Tab page with Live Clock, Live Weather, centered grid, and right-edge pull-tab
  2. `store-assets/screenshot-2-settings-backup-1280x800.png` — Sidebar & Tab Settings showing width/color controls, Excluded Domains, and JSON Backup/Export
  3. `store-assets/screenshot-3-floating-rail-1280x800.png` — Floating sidebar rail with companion web app window alongside a browser tab
- [x] **Small Promo Tile (`440×280`, 24-bit RGB PNG)**: `store-assets/promo-small-440x280.png`
- [x] **Marquee Promo Tile (`1400×560`, 24-bit RGB PNG)**: `store-assets/promo-marquee-1400x560.png`

---

## 5. Optional: Auto-Publish Future Updates from GitHub

After your **first manual upload** creates the item on the Chrome Web Store, you can publish future updates directly from GitHub Actions using **Actions → Publish to Chrome Web Store → Run workflow**:

Add these four **Repository Secrets** under **GitHub → Settings → Secrets and variables → Actions**:
1. `CHROME_EXTENSION_ID` — The 32-character ID shown in the Chrome Web Store Developer Dashboard URL.
2. `CHROME_CLIENT_ID` — OAuth 2.0 Desktop/Web Client ID from Google Cloud Console (with the **Chrome Web Store API** enabled).
3. `CHROME_CLIENT_SECRET` — Matching OAuth 2.0 Client Secret.
4. `CHROME_REFRESH_TOKEN` — OAuth refresh token authorized for scope `https://www.googleapis.com/auth/chromewebstore`.
