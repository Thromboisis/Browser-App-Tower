# Privacy Policy — App Tower Sidebar

**Last Updated:** December 31, 2026

App Tower Sidebar is a browser extension that provides a floating sidebar rail for launching web apps in companion windows, alongside an optional customizable New Tab page. Your privacy is important, and App Tower Sidebar is designed to keep your data on your device.

## 1. Data Stored Locally on Your Device

App Tower Sidebar stores your configuration locally in your browser using `chrome.storage.local`, `localStorage`, and `sessionStorage`:

- **User-configured sidebar apps** (names, destination URLs, Mobile/Desktop mode preference, and cached favicon images)
- **Companion window bounds** (saved window size and position per app)
- **Sidebar preferences** (width, background color, vertical position, per-tab collapsed state, and excluded domains/pages)
- **New Tab preferences** (selected search engine, wallpaper choice, blur toggle, widget visibility, widget grid positions, and optional custom ZIP/postal code)

This data never leaves your browser unless you explicitly use the **Export** feature to save or copy a JSON backup file yourself.

## 2. External Network Requests

App Tower Sidebar does **not** operate any developer-owned backend servers, does **not** collect telemetry or analytics, and does **not** track your browsing history.

To provide specific optional features, the extension makes direct requests from your browser to third-party public services only when needed:

- **Live Clock & Weather on the New Tab page**:
  - If you leave location on **Auto IP**, your browser queries public IP geolocation services (`ipwho.is`, `get.geojs.io`, or `ipapi.co`) to determine your approximate city, coordinates, and timezone.
  - If you enter a **Custom ZIP / postal code**, your browser queries `api.zippopotam.us` or `geocoding-api.open-meteo.com` to resolve that postal code instead of using your IP address.
  - Resolved coordinates are sent to `api.open-meteo.com` solely to retrieve current local weather conditions and timezone.
- **App Icons (Favicons)**:
  - When you add or edit a sidebar app, the extension fetches the site's favicon (via the site's origin or `google.com/s2/favicons`) and caches it locally so icons render reliably.
- **Optional Wallpapers**:
  - If you choose a photographic wallpaper on the New Tab page (such as Bing Daily Rotation, Misty Mountains, Deep Nebula, or a Custom URL), your browser loads that image directly from the selected image host.

## 3. Data Sharing, Selling, and Limited Use

- We do **not** collect, store, sell, rent, or transfer user data to any third parties.
- We do **not** use or transfer data for advertising, profiling, creditworthiness, or lending purposes.
- The use of information received from browser APIs adheres to the **Chrome Web Store User Data Policy**, including the **Limited Use** requirements.

## 4. Your Controls

- You can add, edit, remove, export, or replace your sidebar apps and excluded sites at any time in **Sidebar & Tab Settings** or **New Tab Settings**.
- You can disable the Live Clock or Live Weather widgets, or enter a manual ZIP code instead of Auto IP lookup, at any time in **New Tab Settings**.
- Uninstalling App Tower Sidebar from your browser permanently removes all locally stored extension data.

## 5. Contact

If you have questions or privacy concerns regarding App Tower Sidebar, please open an issue on the extension's GitHub repository or use the support link listed on the Chrome Web Store page.
