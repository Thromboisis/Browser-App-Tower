/**
 * App Tower - New Tab Page Script
 * Manages:
 * 1. Search provider selection (Google, DuckDuckGo, Bing, Ecosia, Brave, Custom)
 * 2. Background wallpapers (Obsidian Glow, Bing Daily Rotation, Mountains, Cosmic, Custom URL) with optional frosted glass blur
 * 3. Draggable Live Clock Applet (IP/location-based time & timezone)
 * 4. Draggable Live Weather Applet (IP/location-based live weather via Open-Meteo)
 * 5. Extension settings (Sidebar width, Sidebar color, Applet positions)
 */

(function () {
  'use strict';

  // DOM Elements
  const bgOverlay = document.getElementById('bg-overlay');
  const gearBtn = document.getElementById('btn-config-gear');
  const modalCard = document.getElementById('config-modal-card');
  const modalDragHeader = document.getElementById('config-modal-drag-header');
  const modalCloseBtn = document.getElementById('modal-btn-close-config');
  const modalDoneBtn = document.getElementById('modal-btn-done');
  const modalResetPosBtn = document.getElementById('modal-btn-reset-pos');

  // Applets
  const clockApplet = document.getElementById('draggable-clock-applet');
  const weatherApplet = document.getElementById('draggable-weather-applet');
  const clockTimeEl = document.getElementById('live-clock-time');
  const clockAmpmEl = document.getElementById('live-clock-ampm');
  const clockDateEl = document.getElementById('live-clock-date');
  const clockLocText = document.getElementById('clock-loc-text');

  const weatherCityBadge = document.getElementById('weather-city-badge');
  const weatherTempVal = document.getElementById('weather-temp-val');
  const weatherConditionText = document.getElementById('weather-condition-text');
  const weatherIconContainer = document.getElementById('weather-icon-container');
  const weatherWindText = document.getElementById('weather-wind-text');
  const weatherHumidityText = document.getElementById('weather-humidity-text');
  const clockLocBadge = document.getElementById('clock-loc-badge');
  const weatherLocBadge = document.getElementById('weather-loc-badge');

  // Search
  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');

  // Settings Controls
  const toggleBlurWallpaper = document.getElementById('toggle-blur-wallpaper');
  const toggleClock = document.getElementById('toggle-clock-applet');
  const toggleWeather = document.getElementById('toggle-weather-applet');
  const toggleGridSnap = document.getElementById('toggle-grid-snap');
  const gridOverlay = document.getElementById('grid-overlay');
  const inputCustomZip = document.getElementById('input-custom-zip');
  const btnSaveZip = document.getElementById('btn-save-zip');
  const btnResetZip = document.getElementById('btn-reset-zip');
  const zipStatusMsg = document.getElementById('zip-status-msg');
  const zipStatusText = document.getElementById('zip-status-text');
  const sectionZipCode = document.getElementById('section-zip-code');
  const providerRadios = document.querySelectorAll('input[name="search-provider"]');
  const customSearchContainer = document.getElementById('custom-search-container');
  const customSearchUrlInput = document.getElementById('custom-search-url');
  const bgRadios = document.querySelectorAll('input[name="bg-type"]');
  const customBgContainer = document.getElementById('custom-bg-container');
  const customBgUrlInput = document.getElementById('custom-bg-url');
  const inputSidebarWidth = document.getElementById('input-sidebar-width');
  const labelSidebarWidth = document.getElementById('label-sidebar-width');
  const colorSwatches = document.querySelectorAll('.color-swatch');
  const inputCustomColor = document.getElementById('input-custom-color');

  // Exclusions & Backup Controls
  const inputExcludeRule = document.getElementById('input-exclude-rule');
  const btnAddExcludeRule = document.getElementById('btn-add-exclude-rule');
  const newtabExclusionList = document.getElementById('newtab-exclusion-list');
  const labelExcludeCount = document.getElementById('label-exclude-count');

  const labelAppsCount = document.getElementById('label-apps-count');
  const btnExportAppsFile = document.getElementById('btn-export-apps-file');
  const btnCopyAppsJson = document.getElementById('btn-copy-apps-json');
  const btnImportAppsFile = document.getElementById('btn-import-apps-file');
  const inputImportAppsFile = document.getElementById('input-import-apps-file');
  const btnTogglePasteJson = document.getElementById('btn-toggle-paste-json');
  const newtabPasteContainer = document.getElementById('newtab-paste-container');
  const textareaPasteJson = document.getElementById('textarea-paste-json');
  const btnImportPastedJson = document.getElementById('btn-import-pasted-json');
  const checkReplaceApps = document.getElementById('check-replace-apps');
  const newtabBackupStatus = document.getElementById('newtab-backup-status');
  const newtabBackupStatusText = document.getElementById('newtab-backup-status-text');

  // Centered Grid System Constants & Helpers
  const GRID_SIZE = 20;

  function getViewportCenter() {
    return {
      x: Math.round(window.innerWidth / 2),
      y: Math.round(window.innerHeight / 2)
    };
  }

  function snapToCenteredGrid(pixelVal, centerVal, step = GRID_SIZE) {
    return centerVal + Math.round((pixelVal - centerVal) / step) * step;
  }

  // Default balanced positions anchored to the center of the screen
  const DEFAULT_CLOCK_OFFSET = { offsetX: -620, offsetY: -160 };
  const DEFAULT_WEATHER_OFFSET = { offsetX: -620, offsetY: 20 };

  // Helper to read cached ZIP synchronously on page boot
  function getCachedZip() {
    try {
      return (localStorage.getItem('app_tower_custom_zip') || '').trim();
    } catch (e) {
      return '';
    }
  }

  // Helper to read cached widget position synchronously on page boot
  function getCachedPos(key, defaultOffset) {
    try {
      const raw = localStorage.getItem('app_tower_' + key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed) {
          if (typeof parsed.offsetX === 'number' && typeof parsed.offsetY === 'number') {
            return {
              offsetX: parsed.offsetX,
              offsetY: parsed.offsetY
            };
          }
          if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
            const center = getViewportCenter();
            return {
              offsetX: Math.round((parsed.x - center.x) / GRID_SIZE) * GRID_SIZE,
              offsetY: Math.round((parsed.y - center.y) / GRID_SIZE) * GRID_SIZE
            };
          }
        }
      }
    } catch (e) {}
    return defaultOffset;
  }

  function calculateAppletPixelPos(offset, appletEl) {
    const center = getViewportCenter();
    const w = appletEl ? (appletEl.offsetWidth || 280) : 280;
    const h = appletEl ? (appletEl.offsetHeight || 140) : 140;
    const pad = 16;

    const offX = (offset && typeof offset.offsetX === 'number') ? offset.offsetX : (offset && typeof offset.x === 'number' ? offset.x - center.x : 0);
    const offY = (offset && typeof offset.offsetY === 'number') ? offset.offsetY : (offset && typeof offset.y === 'number' ? offset.y - center.y : 0);

    const targetLeft = center.x + offX;
    const targetTop = center.y + offY;

    const maxLeft = Math.max(pad, window.innerWidth - w - pad);
    const maxTop = Math.max(pad, window.innerHeight - h - pad);

    return {
      left: Math.max(pad, Math.min(maxLeft, Math.round(targetLeft))),
      top: Math.max(pad, Math.min(maxTop, Math.round(targetTop)))
    };
  }

  const initialCachedZip = getCachedZip();
  const initialClockPos = getCachedPos('clock_pos', DEFAULT_CLOCK_OFFSET);
  const initialWeatherPos = getCachedPos('weather_pos', DEFAULT_WEATHER_OFFSET);

  // Immediately position applets before first paint on the centered grid
  if (clockApplet) {
    const p = calculateAppletPixelPos(initialClockPos, clockApplet);
    clockApplet.style.left = `${p.left}px`;
    clockApplet.style.top = `${p.top}px`;
  }
  if (weatherApplet) {
    const p = calculateAppletPixelPos(initialWeatherPos, weatherApplet);
    weatherApplet.style.left = `${p.left}px`;
    weatherApplet.style.top = `${p.top}px`;
  }

  // State
  let settings = {
    search_provider: 'google',
    custom_search_url: '',
    bg_type: 'gradient',
    custom_bg_url: '',
    blur_bg: false, // Crisp high-definition wallpaper by default!
    show_clock: true,
    show_weather: true,
    grid_snap: true, // Snap to centered grid enabled by default
    custom_zip: initialCachedZip, // Custom ZIP code for weather & time (empty for Auto IP)
    clock_pos: initialClockPos,
    weather_pos: initialWeatherPos,
    dock_width: 44,
    dock_color: '#12141a',
    dock_top: 100
  };

  let dockApps = [];
  let excludedSites = [];

  function normalizeExclusionRule(raw) {
    if (!raw || typeof raw !== 'string') return '';
    let s = raw.trim().replace(/#.*$/, '');
    if (!s) return '';

    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        const host = u.hostname.toLowerCase().replace(/^www\./, '');
        const cleanPath = (u.pathname || '/').replace(/\/+$/, '');
        if (!cleanPath && !u.search) {
          return host;
        }
        return (host + (cleanPath || '/') + (u.search || '')).toLowerCase();
      } catch (e) {
        s = s.replace(/^https?:\/\//i, '');
      }
    }

    s = s.toLowerCase().replace(/^(\*\.|www\.)+/, '');
    if (s.includes('/')) {
      if (!/^[^/]+\/$/.test(s)) {
        s = s.replace(/\/+$/, '');
      }
    }
    return s;
  }

  const SEARCH_PROVIDERS = {
    google: { name: 'Google', url: 'https://www.google.com/search?q=' },
    duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
    bing: { name: 'Bing', url: 'https://www.bing.com/search?q=' },
    ecosia: { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=' },
    brave: { name: 'Brave', url: 'https://search.brave.com/search?q=' },
    custom: { name: 'Custom', url: '' }
  };

  const WALLPAPERS = {
    gradient: '',
    bing: 'https://bing.biturl.top/?resolution=1920&format=image&index=0',
    mountain: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1920&q=80',
    cosmic: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=1920&q=80'
  };

  // 1. Load Settings from chrome.storage.local
  function loadSettings() {
    chrome.storage.local.get([
      'search_provider',
      'custom_search_url',
      'bg_type',
      'custom_bg_url',
      'blur_bg',
      'show_clock',
      'show_weather',
      'grid_snap',
      'custom_zip',
      'clock_pos',
      'weather_pos',
      'dock_width',
      'dock_color',
      'dock_top',
      'dock_apps',
      'excluded_sites'
    ], (data) => {
      if (data.search_provider) settings.search_provider = data.search_provider;
      if (data.custom_search_url) settings.custom_search_url = data.custom_search_url;
      if (data.bg_type) settings.bg_type = data.bg_type;
      if (data.custom_bg_url) settings.custom_bg_url = data.custom_bg_url;
      if (typeof data.blur_bg === 'boolean') settings.blur_bg = data.blur_bg;
      if (typeof data.show_clock === 'boolean') settings.show_clock = data.show_clock;
      if (typeof data.show_weather === 'boolean') settings.show_weather = data.show_weather;
      if (typeof data.grid_snap === 'boolean') settings.grid_snap = data.grid_snap;
      if (typeof data.custom_zip === 'string') {
        settings.custom_zip = data.custom_zip.trim();
        try {
          if (settings.custom_zip) {
            localStorage.setItem('app_tower_custom_zip', settings.custom_zip);
          } else {
            localStorage.removeItem('app_tower_custom_zip');
          }
        } catch (e) {}
      }
      if (data.clock_pos) {
        if (typeof data.clock_pos.offsetX === 'number' && typeof data.clock_pos.offsetY === 'number') {
          settings.clock_pos = data.clock_pos;
        } else if (typeof data.clock_pos.x === 'number') {
          const center = getViewportCenter();
          settings.clock_pos = {
            offsetX: Math.round((data.clock_pos.x - center.x) / GRID_SIZE) * GRID_SIZE,
            offsetY: Math.round((data.clock_pos.y - center.y) / GRID_SIZE) * GRID_SIZE,
            x: data.clock_pos.x,
            y: data.clock_pos.y
          };
        }
        try {
          localStorage.setItem('app_tower_clock_pos', JSON.stringify(settings.clock_pos));
        } catch (e) {}
      }
      if (data.weather_pos) {
        if (typeof data.weather_pos.offsetX === 'number' && typeof data.weather_pos.offsetY === 'number') {
          settings.weather_pos = data.weather_pos;
        } else if (typeof data.weather_pos.x === 'number') {
          const center = getViewportCenter();
          settings.weather_pos = {
            offsetX: Math.round((data.weather_pos.x - center.x) / GRID_SIZE) * GRID_SIZE,
            offsetY: Math.round((data.weather_pos.y - center.y) / GRID_SIZE) * GRID_SIZE,
            x: data.weather_pos.x,
            y: data.weather_pos.y
          };
        }
        try {
          localStorage.setItem('app_tower_weather_pos', JSON.stringify(settings.weather_pos));
        } catch (e) {}
      }
      if (typeof data.dock_width === 'number') settings.dock_width = data.dock_width;
      if (data.dock_color) settings.dock_color = data.dock_color;
      if (typeof data.dock_top === 'number') settings.dock_top = data.dock_top;
      if (Array.isArray(data.dock_apps)) dockApps = data.dock_apps;
      if (Array.isArray(data.excluded_sites)) excludedSites = data.excluded_sites;

      applySettingsToUI();
      fetchLiveWeather();
    });
  }

  // 2. Apply Settings to UI
  function applySettingsToUI() {
    applyWallpaper(settings.bg_type, settings.custom_bg_url);

    // Toggle states
    if (toggleBlurWallpaper) toggleBlurWallpaper.checked = !!settings.blur_bg;
    if (toggleClock) toggleClock.checked = !!settings.show_clock;
    if (toggleWeather) toggleWeather.checked = !!settings.show_weather;
    if (toggleGridSnap) toggleGridSnap.checked = settings.grid_snap !== false;

    // ZIP Code input
    if (inputCustomZip && document.activeElement !== inputCustomZip) {
      inputCustomZip.value = settings.custom_zip || '';
    }

    // Clock visibility & position (calculated relative to screen center)
    if (clockApplet) {
      clockApplet.style.display = settings.show_clock ? 'block' : 'none';
      const pos = calculateAppletPixelPos(settings.clock_pos, clockApplet);
      clockApplet.style.left = `${pos.left}px`;
      clockApplet.style.top = `${pos.top}px`;
    }

    // Weather visibility & position (calculated relative to screen center)
    if (weatherApplet) {
      weatherApplet.style.display = settings.show_weather ? 'block' : 'none';
      const pos = calculateAppletPixelPos(settings.weather_pos, weatherApplet);
      weatherApplet.style.left = `${pos.left}px`;
      weatherApplet.style.top = `${pos.top}px`;
    }

    // Search provider radio & placeholder
    providerRadios.forEach(r => {
      r.checked = r.value === settings.search_provider;
    });
    if (customSearchContainer) {
      customSearchContainer.style.display = settings.search_provider === 'custom' ? 'flex' : 'none';
    }
    if (customSearchUrlInput) {
      customSearchUrlInput.value = settings.custom_search_url || '';
    }

    // Background type radios
    bgRadios.forEach(r => {
      r.checked = r.value === settings.bg_type;
    });
    if (customBgContainer) {
      customBgContainer.style.display = settings.bg_type === 'custom' ? 'flex' : 'none';
    }
    if (customBgUrlInput) {
      customBgUrlInput.value = settings.custom_bg_url || '';
    }

    // Update search placeholder
    if (searchInput) {
      const currentProv = SEARCH_PROVIDERS[settings.search_provider];
      const provName = currentProv ? currentProv.name : 'Web';
      searchInput.placeholder = `Search with ${provName} or enter a URL...`;
    }

    // Sidebar settings
    if (inputSidebarWidth) {
      inputSidebarWidth.value = String(settings.dock_width);
    }
    if (labelSidebarWidth) {
      labelSidebarWidth.textContent = `${settings.dock_width}px`;
    }

    colorSwatches.forEach(s => {
      if (s.getAttribute('data-color') === settings.dock_color) {
        s.classList.add('active');
      } else {
        s.classList.remove('active');
      }
    });
    if (inputCustomColor) {
      inputCustomColor.value = settings.dock_color;
    }

    renderExclusionsAndBackupMeta();
  }

  function renderExclusionsAndBackupMeta() {
    if (labelAppsCount) {
      labelAppsCount.textContent = `${dockApps.length} ${dockApps.length === 1 ? 'app' : 'apps'}`;
    }
    if (labelExcludeCount) {
      labelExcludeCount.textContent = `${excludedSites.length} ${excludedSites.length === 1 ? 'rule' : 'rules'}`;
    }
    if (!newtabExclusionList) return;
    newtabExclusionList.innerHTML = '';
    if (!excludedSites.length) {
      const empty = document.createElement('div');
      empty.className = 'newtab-exclusion-empty';
      empty.textContent = 'No excluded pages or domains yet.';
      newtabExclusionList.appendChild(empty);
      return;
    }
    excludedSites.forEach((rule) => {
      const row = document.createElement('div');
      row.className = 'newtab-exclusion-item';

      const tag = document.createElement('span');
      tag.className = 'newtab-exclusion-tag';
      tag.textContent = rule.includes('/') ? 'Page' : 'Domain';

      const pattern = document.createElement('span');
      pattern.className = 'newtab-exclusion-pattern';
      pattern.textContent = rule;
      pattern.title = rule;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'newtab-exclusion-remove';
      btn.innerHTML = '&times;';
      btn.title = `Remove ${rule}`;
      btn.addEventListener('click', () => {
        excludedSites = excludedSites.filter((r) => r !== rule);
        chrome.storage.local.set({ excluded_sites: excludedSites });
        renderExclusionsAndBackupMeta();
      });

      row.appendChild(tag);
      row.appendChild(pattern);
      row.appendChild(btn);
      newtabExclusionList.appendChild(row);
    });
  }

  // 3. Wallpaper Helper
  function applyWallpaper(bgType, customUrl) {
    if (!bgOverlay) return;

    if (settings.blur_bg) {
      bgOverlay.classList.add('is-blurred');
    } else {
      bgOverlay.classList.remove('is-blurred');
    }

    if (bgType === 'gradient') {
      bgOverlay.style.backgroundImage = '';
      bgOverlay.classList.remove('has-wallpaper');
      bgOverlay.classList.remove('is-blurred');
    } else if (bgType === 'custom' && customUrl) {
      bgOverlay.style.backgroundImage = `url("${customUrl}")`;
      bgOverlay.classList.add('has-wallpaper');
    } else if (WALLPAPERS[bgType]) {
      bgOverlay.style.backgroundImage = `url("${WALLPAPERS[bgType]}")`;
      bgOverlay.classList.add('has-wallpaper');
    } else {
      bgOverlay.style.backgroundImage = '';
      bgOverlay.classList.remove('has-wallpaper');
      bgOverlay.classList.remove('is-blurred');
    }
  }

  // 4. Live Clock & Geolocation/IP Time
  let resolvedCity = '';
  let resolvedTimezone = '';

  // Synchronously restore cached location for this ZIP if available so UI doesn't flicker or show Auto IP
  try {
    const cachedLocRaw = localStorage.getItem('app_tower_cached_loc');
    if (cachedLocRaw) {
      const cached = JSON.parse(cachedLocRaw);
      if (cached && (initialCachedZip ? cached.zip === initialCachedZip : !cached.zip)) {
        if (cached.city) {
          resolvedCity = cached.city;
          if (clockLocText) clockLocText.textContent = resolvedCity;
          if (weatherCityBadge) weatherCityBadge.textContent = resolvedCity;
        }
        if (cached.tz) {
          resolvedTimezone = cached.tz;
        }
        if (cached.temp && weatherTempVal) {
          weatherTempVal.textContent = `${cached.temp}°F`;
        }
        if (cached.condition && weatherConditionText) {
          weatherConditionText.textContent = cached.condition;
        }
      }
    } else if (initialCachedZip) {
      if (clockLocText) clockLocText.textContent = `ZIP ${initialCachedZip}`;
      if (weatherCityBadge) weatherCityBadge.textContent = `ZIP ${initialCachedZip}`;
    }
  } catch (e) {}

  function updateClock() {
    const now = new Date();

    if (resolvedTimezone) {
      try {
        const timeParts = new Intl.DateTimeFormat('en-US', {
          timeZone: resolvedTimezone,
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        }).formatToParts(now);

        const hourVal = timeParts.find(p => p.type === 'hour')?.value || '12';
        const minuteVal = timeParts.find(p => p.type === 'minute')?.value || '00';
        const dayPeriod = timeParts.find(p => p.type === 'dayPeriod')?.value?.toUpperCase() || 'AM';

        if (clockTimeEl) clockTimeEl.textContent = `${hourVal}:${minuteVal}`;
        if (clockAmpmEl) clockAmpmEl.textContent = dayPeriod;

        if (clockDateEl) {
          const dateOptions = { timeZone: resolvedTimezone, weekday: 'long', month: 'long', day: 'numeric' };
          clockDateEl.textContent = new Intl.DateTimeFormat('en-US', dateOptions).format(now);
        }
        return;
      } catch (e) {
        // Fallback to local time below
      }
    }

    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const isAm = hours < 12;
    hours = hours % 12;
    if (hours === 0) hours = 12;

    if (clockTimeEl) {
      clockTimeEl.textContent = `${hours}:${minutes}`;
    }
    if (clockAmpmEl) {
      clockAmpmEl.textContent = isAm ? 'AM' : 'PM';
    }
    if (clockDateEl) {
      const options = { weekday: 'long', month: 'long', day: 'numeric' };
      clockDateEl.textContent = now.toLocaleDateString(undefined, options);
    }
  }

  updateClock();
  setInterval(updateClock, 1000);

  let latestWeatherRequestId = 0;

  // Resilient multi-source Auto-IP locator (handles rate-limiting, CORS, and fallbacks)
  async function detectAutoIpLocation() {
    // 1. Try ipwho.is (CORS open, fast, accurate)
    try {
      const res = await fetch('https://ipwho.is/');
      if (res.ok) {
        const data = await res.json();
        if (data && data.success !== false && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          const region = data.region_code || data.region || '';
          const city = data.city ? (region ? `${data.city}, ${region}` : data.city) : (data.country || 'Local');
          const tz = data.timezone && data.timezone.id ? data.timezone.id : '';
          return { lat: data.latitude, lon: data.longitude, city, tz };
        }
      }
    } catch (e) {}

    // 2. Try geojs.io (Free open-source GEO IP, CORS open, zero rate-limits)
    try {
      const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
      if (res.ok) {
        const data = await res.json();
        const lat = parseFloat(data.latitude);
        const lon = parseFloat(data.longitude);
        if (!isNaN(lat) && !isNaN(lon)) {
          const region = data.region || '';
          const city = data.city ? (region ? `${data.city}, ${region}` : data.city) : (data.country || 'Local');
          const tz = data.timezone || '';
          return { lat, lon, city, tz };
        }
      }
    } catch (e) {}

    // 3. Try ipapi.co
    try {
      const res = await fetch('https://ipapi.co/json/');
      if (res.ok) {
        const data = await res.json();
        if (data && !data.error && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          const region = data.region_code || data.region || '';
          const city = data.city ? (region ? `${data.city}, ${region}` : data.city) : 'Local';
          const tz = data.timezone || '';
          return { lat: data.latitude, lon: data.longitude, city, tz };
        }
      }
    } catch (e) {}

    // 4. Local browser Intl timezone fallback
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (tz) {
        const cityName = tz.split('/').pop().replace(/_/g, ' ');
        return { lat: 40.7128, lon: -74.0060, city: cityName, tz };
      }
    } catch (e) {}

    return { lat: 40.7128, lon: -74.0060, city: 'Local Area', tz: '' };
  }

  // 5. Live Weather with Open-Meteo & Geo-IP or Custom ZIP Code
  async function fetchLiveWeather() {
    const currentRequestId = ++latestWeatherRequestId;

    try {
      let lat = 40.7128;
      let lon = -74.0060;
      let city = 'New York';
      let tz = '';
      let isCustom = false;

      // Always read current custom ZIP from settings or fallback to cached synchronous storage
      const userZip = (typeof settings.custom_zip === 'string' ? settings.custom_zip : getCachedZip()).trim();

      if (userZip) {
        if (zipStatusMsg) zipStatusMsg.className = 'zip-status-msg is-loading';
        if (zipStatusText) zipStatusText.textContent = `Resolving location for "${userZip}"...`;

        let geoSuccess = false;

        // 1. Try US 5-digit ZIP via zippopotam.us (fastest, CORS-enabled, official US zip DB)
        if (/^\d{5}$/.test(userZip)) {
          try {
            const zipRes = await fetch(`https://api.zippopotam.us/us/${userZip}`);
            if (zipRes.ok) {
              const zipData = await zipRes.json();
              if (zipData && Array.isArray(zipData.places) && zipData.places.length > 0) {
                const place = zipData.places[0];
                lat = parseFloat(place.latitude);
                lon = parseFloat(place.longitude);
                city = `${place['place name']}, ${place['state abbreviation']}`;
                geoSuccess = true;
                isCustom = true;
              }
            }
          } catch (e) {
            // fallback to open-meteo search
          }
        }

        // 2. If not 5-digit US or if zippopotam failed, try Open-Meteo geocoding search
        if (!geoSuccess) {
          try {
            const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(userZip)}&count=1&language=en&format=json`;
            const geoRes = await fetch(geoUrl);
            if (geoRes.ok) {
              const geoData = await geoRes.json();
              if (geoData && Array.isArray(geoData.results) && geoData.results.length > 0) {
                const r = geoData.results[0];
                lat = r.latitude;
                lon = r.longitude;
                const stateOrCountry = r.admin1 || (r.country_code ? r.country_code.toUpperCase() : '');
                city = stateOrCountry ? `${r.name}, ${stateOrCountry}` : r.name;
                if (r.timezone) tz = r.timezone;
                geoSuccess = true;
                isCustom = true;
              }
            }
          } catch (e) {
            // failed
          }
        }

        if (!geoSuccess) {
          if (currentRequestId !== latestWeatherRequestId) return;
          if (zipStatusMsg) zipStatusMsg.className = 'zip-status-msg is-error';
          if (zipStatusText) zipStatusText.textContent = `ZIP "${userZip}" not found.`;
          // If a custom zip was entered by the user, do NOT wipe it out with Auto IP!
          if (!resolvedCity) {
            resolvedCity = `ZIP ${userZip}`;
            if (clockLocText) clockLocText.textContent = resolvedCity;
            if (weatherCityBadge) weatherCityBadge.textContent = resolvedCity;
          }
          return;
        }
      } else {
        // Auto IP mode
        if (zipStatusMsg) zipStatusMsg.className = 'zip-status-msg is-loading';
        if (zipStatusText) zipStatusText.textContent = 'Detecting location via IP...';

        const autoLoc = await detectAutoIpLocation();
        lat = autoLoc.lat;
        lon = autoLoc.lon;
        city = autoLoc.city;
        if (autoLoc.tz) tz = autoLoc.tz;
      }

      // Check request sequence before updating DOM
      if (currentRequestId !== latestWeatherRequestId) return;

      resolvedCity = city;
      if (clockLocText) {
        clockLocText.textContent = city;
      }
      if (weatherCityBadge) {
        weatherCityBadge.textContent = city;
      }

      // 3. Fetch live weather & exact timezone from open-meteo (zero API key needed)
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relativehumidity_2m&temperature_unit=fahrenheit&windspeed_unit=mph&timezone=auto`;
      const res = await fetch(weatherUrl);
      if (!res.ok) throw new Error('Weather fetch failed');
      const data = await res.json();

      if (currentRequestId !== latestWeatherRequestId) return;

      let currentTemp = 72;
      let weatherInfo = null;

      if (data) {
        if (data.timezone) {
          resolvedTimezone = data.timezone;
        } else if (tz) {
          resolvedTimezone = tz;
        }

        // Refresh clock to match the detected timezone immediately
        updateClock();

        if (data.current_weather) {
          const current = data.current_weather;
          currentTemp = Math.round(current.temperature);
          const code = current.weathercode;
          const wind = Math.round(current.windspeed);

          if (weatherTempVal) weatherTempVal.textContent = `${currentTemp}°F`;
          if (weatherWindText) weatherWindText.textContent = `Wind: ${wind} mph`;

          weatherInfo = mapWeatherCode(code);
          if (weatherConditionText) weatherConditionText.textContent = weatherInfo.condition;
          if (weatherIconContainer) weatherIconContainer.innerHTML = weatherInfo.svg;

          if (data.hourly && data.hourly.relativehumidity_2m && weatherHumidityText) {
            const humidity = data.hourly.relativehumidity_2m[0] || 55;
            weatherHumidityText.textContent = `Humidity: ${humidity}%`;
          }
        }
      }

      // Cache resolved data to localStorage for instant flicker-free load on refresh/newtab
      try {
        localStorage.setItem('app_tower_cached_loc', JSON.stringify({
          zip: userZip,
          city,
          tz: resolvedTimezone,
          temp: currentTemp,
          condition: weatherInfo ? weatherInfo.condition : ''
        }));
      } catch (e) {}

      // Update status text in settings modal
      if (isCustom) {
        if (zipStatusMsg) zipStatusMsg.className = 'zip-status-msg is-custom';
        const tzLabel = resolvedTimezone ? ` (${resolvedTimezone})` : '';
        if (zipStatusText) zipStatusText.textContent = `Custom ZIP ${userZip}: ${city}${tzLabel}`;
      } else if (!userZip) {
        if (zipStatusMsg) zipStatusMsg.className = 'zip-status-msg';
        const tzLabel = resolvedTimezone ? ` (${resolvedTimezone})` : '';
        if (zipStatusText) zipStatusText.textContent = `Auto IP: ${city}${tzLabel}`;
      }
    } catch (err) {
      if (currentRequestId !== latestWeatherRequestId) return;
      if (!resolvedCity) {
        if (clockLocText) clockLocText.textContent = 'Current Time';
        if (weatherCityBadge) weatherCityBadge.textContent = 'Weather';
        if (weatherTempVal) weatherTempVal.textContent = '72°F';
        if (weatherConditionText) weatherConditionText.textContent = 'Fair';
      }
    }
  }

  function mapWeatherCode(code) {
    if (code === 0) {
      return {
        condition: 'Clear Sky',
        svg: `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#fbbf24" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`
      };
    } else if (code >= 1 && code <= 3) {
      return {
        condition: 'Partly Cloudy',
        svg: `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#93c5fd" stroke-width="2"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`
      };
    } else if (code >= 45 && code <= 48) {
      return {
        condition: 'Foggy',
        svg: `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#94a3b8" stroke-width="2"><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="14" x2="21" y2="14"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`
      };
    } else if (code >= 51 && code <= 67) {
      return {
        condition: 'Rain Showers',
        svg: `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#60a5fa" stroke-width="2"><line x1="16" y1="13" x2="16" y2="21"/><line x1="8" y1="13" x2="8" y2="21"/><line x1="12" y1="15" x2="12" y2="23"/><path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"/></svg>`
      };
    } else if (code >= 71 && code <= 77) {
      return {
        condition: 'Snow',
        svg: `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#e2e8f0" stroke-width="2"><path d="M20 17.58A5 5 0 0 0 18 8h-1.26A8 8 0 1 0 4 16.25"/><line x1="8" y1="16" x2="8.01" y2="16"/><line x1="8" y1="20" x2="8.01" y2="20"/><line x1="12" y1="18" x2="12.01" y2="18"/><line x1="12" y1="22" x2="12.01" y2="22"/><line x1="16" y1="16" x2="16.01" y2="16"/><line x1="16" y1="20" x2="16.01" y2="20"/></svg>`
      };
    } else if (code >= 80 && code <= 99) {
      return {
        condition: 'Thunderstorm',
        svg: `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M19 16.9A5 5 0 0 0 18 7h-1.26a8 8 0 1 0-11.62 9"/><polygon points="13 11 9 17 15 17 11 23"/></svg>`
      };
    }
    return {
      condition: 'Overcast',
      svg: `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#93c5fd" stroke-width="2"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`
    };
  }

  // Refresh live weather periodically (initial fetch is safely called inside loadSettings)
  setInterval(fetchLiveWeather, 15 * 60 * 1000);

  // 6. Draggable Applets Behavior with Centered Grid Snapping
  function makeAppletDraggable(appletEl, storageKey) {
    if (!appletEl) return;

    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let initialLeft = 0;
    let initialTop = 0;

    appletEl.addEventListener('mousedown', (e) => {
      // Don't drag if clicking buttons, links, inputs, or clickable location badges
      if (e.target.closest('button, a, input, select, textarea, .clickable, #weather-city-badge, #clock-loc-badge, #weather-loc-badge')) {
        return;
      }

      isDragging = true;
      appletEl.classList.add('is-dragging');
      if (gridOverlay && settings.grid_snap !== false) {
        gridOverlay.classList.add('is-active');
      }

      startX = e.clientX;
      startY = e.clientY;

      const rect = appletEl.getBoundingClientRect();
      initialLeft = rect.left;
      initialTop = rect.top;

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
      e.preventDefault();
    });

    function onMouseMove(e) {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      let rawLeft = initialLeft + dx;
      let rawTop = initialTop + dy;

      const center = getViewportCenter();
      let targetLeft = rawLeft;
      let targetTop = rawTop;

      if (settings.grid_snap !== false) {
        targetLeft = snapToCenteredGrid(rawLeft, center.x, GRID_SIZE);
        targetTop = snapToCenteredGrid(rawTop, center.y, GRID_SIZE);
      }

      const pad = 16;
      const maxLeft = Math.max(pad, window.innerWidth - appletEl.offsetWidth - pad);
      const maxTop = Math.max(pad, window.innerHeight - appletEl.offsetHeight - pad);

      targetLeft = Math.max(pad, Math.min(maxLeft, targetLeft));
      targetTop = Math.max(pad, Math.min(maxTop, targetTop));

      appletEl.style.left = `${targetLeft}px`;
      appletEl.style.top = `${targetTop}px`;
    }

    function onMouseUp() {
      if (!isDragging) return;
      isDragging = false;
      appletEl.classList.remove('is-dragging');
      if (gridOverlay) gridOverlay.classList.remove('is-active');
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);

      const rect = appletEl.getBoundingClientRect();
      const center = getViewportCenter();

      // Store as center-relative grid offset
      let offsetX = Math.round(rect.left - center.x);
      let offsetY = Math.round(rect.top - center.y);

      if (settings.grid_snap !== false) {
        offsetX = Math.round((rect.left - center.x) / GRID_SIZE) * GRID_SIZE;
        offsetY = Math.round((rect.top - center.y) / GRID_SIZE) * GRID_SIZE;
      }

      const posData = {
        offsetX,
        offsetY,
        x: Math.round(rect.left),
        y: Math.round(rect.top)
      };

      settings[storageKey] = posData;

      // Persist to both localStorage (instant sync on boot) and chrome.storage.local
      try {
        localStorage.setItem('app_tower_' + storageKey, JSON.stringify(posData));
      } catch (e) {}

      const saveObj = {};
      saveObj[storageKey] = posData;
      chrome.storage.local.set(saveObj);
    }
  }

  makeAppletDraggable(clockApplet, 'clock_pos');
  makeAppletDraggable(weatherApplet, 'weather_pos');

  // Reposition applets on window resize so they maintain their centered grid placement regardless of window size
  window.addEventListener('resize', () => {
    if (clockApplet && settings.show_clock) {
      const pos = calculateAppletPixelPos(settings.clock_pos, clockApplet);
      clockApplet.style.left = `${pos.left}px`;
      clockApplet.style.top = `${pos.top}px`;
    }
    if (weatherApplet && settings.show_weather) {
      const pos = calculateAppletPixelPos(settings.weather_pos, weatherApplet);
      weatherApplet.style.left = `${pos.left}px`;
      weatherApplet.style.top = `${pos.top}px`;
    }
  });

  // 7. Search Form Submission
  if (searchForm && searchInput) {
    searchInput.focus();

    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = searchInput.value.trim();
      if (!raw) return;

      // Direct URL check
      const isHttp = /^https?:\/\//i.test(raw);
      const isDomain = /^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}(:\d+)?(\/.*)?$/i.test(raw);

      if (isHttp) {
        window.location.href = raw;
      } else if (isDomain) {
        window.location.href = `https://${raw}`;
      } else {
        const query = encodeURIComponent(raw);
        if (settings.search_provider === 'custom' && settings.custom_search_url) {
          const finalUrl = settings.custom_search_url.includes('{q}')
            ? settings.custom_search_url.replace('{q}', query)
            : `${settings.custom_search_url}${query}`;
          window.location.href = finalUrl;
        } else {
          const provider = SEARCH_PROVIDERS[settings.search_provider] || SEARCH_PROVIDERS.google;
          window.location.href = `${provider.url}${query}`;
        }
      }
    });

    window.addEventListener('focus', () => {
      searchInput.focus();
    });
  }

  // 8. Settings Modal Open/Close, Positioning underneath Gear, & Draggable Interactions
  let isModalMovableInitialized = false;

  function positionModalUnderneathGear() {
    if (!modalCard || !gearBtn) return;
    const gearRect = gearBtn.getBoundingClientRect();
    const modalWidth = modalCard.offsetWidth || 480;
    
    // Position right-aligned underneath the gear icon
    let leftPos = gearRect.right - modalWidth;
    let topPos = gearRect.bottom + 12;

    // Viewport clamps
    leftPos = Math.max(16, Math.min(window.innerWidth - modalWidth - 16, leftPos));
    topPos = Math.max(16, Math.min(window.innerHeight - 300, topPos));

    modalCard.style.left = `${Math.round(leftPos)}px`;
    modalCard.style.top = `${Math.round(topPos)}px`;
    modalCard.style.right = 'auto';
    modalCard.style.bottom = 'auto';
  }

  function openSettingsModal() {
    if (!modalCard) return;
    const isAlreadyOpen = modalCard.classList.contains('open');
    if (isAlreadyOpen) {
      closeSettingsModal();
      return;
    }

    modalCard.classList.add('open');
    positionModalUnderneathGear();

    if (!isModalMovableInitialized) {
      initModalDragging();
      isModalMovableInitialized = true;
    }
  }

  function closeSettingsModal() {
    if (!modalCard) return;
    modalCard.classList.remove('open');
  }

  function initModalDragging() {
    if (!modalCard || !modalDragHeader) return;

    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let initialLeft = 0;
    let initialTop = 0;

    modalDragHeader.addEventListener('mousedown', (e) => {
      // Don't drag if clicking close button
      if (e.target.closest('#modal-btn-close-config')) return;

      isDragging = true;
      modalCard.classList.add('is-dragging');

      startX = e.clientX;
      startY = e.clientY;

      const rect = modalCard.getBoundingClientRect();
      initialLeft = rect.left;
      initialTop = rect.top;

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
      e.preventDefault();
    });

    function onMouseMove(e) {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      let newLeft = initialLeft + dx;
      let newTop = initialTop + dy;

      const maxLeft = Math.max(10, window.innerWidth - modalCard.offsetWidth - 16);
      const maxTop = Math.max(10, window.innerHeight - 100);

      newLeft = Math.max(10, Math.min(maxLeft, newLeft));
      newTop = Math.max(10, Math.min(maxTop, newTop));

      modalCard.style.left = `${Math.round(newLeft)}px`;
      modalCard.style.top = `${Math.round(newTop)}px`;
      modalCard.style.right = 'auto';
      modalCard.style.bottom = 'auto';
    }

    function onMouseUp() {
      if (!isDragging) return;
      isDragging = false;
      modalCard.classList.remove('is-dragging');
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }
  }

  if (gearBtn) gearBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openSettingsModal();
  });
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeSettingsModal();
  });
  if (modalDoneBtn) modalDoneBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeSettingsModal();
  });

  // Clicking outside the modal card closes it
  document.addEventListener('click', (e) => {
    if (!modalCard || !modalCard.classList.contains('open')) return;
    if (gearBtn && gearBtn.contains(e.target)) return;
    if (!modalCard.contains(e.target)) {
      closeSettingsModal();
    }
  });

  // Blur Wallpaper Toggle
  if (toggleBlurWallpaper) {
    toggleBlurWallpaper.addEventListener('change', () => {
      settings.blur_bg = toggleBlurWallpaper.checked;
      chrome.storage.local.set({ blur_bg: settings.blur_bg });
      applySettingsToUI();
    });
  }

  // Clock Applet Toggle
  if (toggleClock) {
    toggleClock.addEventListener('change', () => {
      settings.show_clock = toggleClock.checked;
      chrome.storage.local.set({ show_clock: settings.show_clock });
      applySettingsToUI();
    });
  }

  // Weather Applet Toggle
  if (toggleWeather) {
    toggleWeather.addEventListener('change', () => {
      settings.show_weather = toggleWeather.checked;
      chrome.storage.local.set({ show_weather: settings.show_weather });
      applySettingsToUI();
    });
  }

  // Centered Grid Snapping Toggle
  if (toggleGridSnap) {
    toggleGridSnap.addEventListener('change', () => {
      settings.grid_snap = toggleGridSnap.checked;
      chrome.storage.local.set({ grid_snap: settings.grid_snap });
      if (settings.grid_snap) {
        // Snap existing positions to centered grid immediately
        if (settings.clock_pos) {
          settings.clock_pos.offsetX = Math.round(settings.clock_pos.offsetX / GRID_SIZE) * GRID_SIZE;
          settings.clock_pos.offsetY = Math.round(settings.clock_pos.offsetY / GRID_SIZE) * GRID_SIZE;
          try {
            localStorage.setItem('app_tower_clock_pos', JSON.stringify(settings.clock_pos));
          } catch (e) {}
          chrome.storage.local.set({ clock_pos: settings.clock_pos });
        }
        if (settings.weather_pos) {
          settings.weather_pos.offsetX = Math.round(settings.weather_pos.offsetX / GRID_SIZE) * GRID_SIZE;
          settings.weather_pos.offsetY = Math.round(settings.weather_pos.offsetY / GRID_SIZE) * GRID_SIZE;
          try {
            localStorage.setItem('app_tower_weather_pos', JSON.stringify(settings.weather_pos));
          } catch (e) {}
          chrome.storage.local.set({ weather_pos: settings.weather_pos });
        }
        applySettingsToUI();
      }
    });
  }

  // Location & Weather ZIP Code Controls
  function applyCustomZip() {
    if (!inputCustomZip) return;
    const val = inputCustomZip.value.trim();
    settings.custom_zip = val;
    try {
      if (val) {
        localStorage.setItem('app_tower_custom_zip', val);
      } else {
        localStorage.removeItem('app_tower_custom_zip');
        localStorage.removeItem('app_tower_cached_loc');
      }
    } catch (e) {}
    chrome.storage.local.set({ custom_zip: val });
    fetchLiveWeather();
  }

  function focusZipSetting() {
    openSettingsModal();
    if (sectionZipCode) {
      sectionZipCode.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (inputCustomZip) {
      setTimeout(() => {
        inputCustomZip.focus();
        inputCustomZip.select();
      }, 150);
    }
  }

  if (clockLocBadge) {
    clockLocBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      focusZipSetting();
    });
  }

  if (weatherLocBadge) {
    weatherLocBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      focusZipSetting();
    });
  }

  if (btnSaveZip) {
    btnSaveZip.addEventListener('click', () => {
      applyCustomZip();
    });
  }

  if (inputCustomZip) {
    inputCustomZip.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCustomZip();
      }
    });
  }

  if (btnResetZip) {
    btnResetZip.addEventListener('click', () => {
      if (inputCustomZip) inputCustomZip.value = '';
      settings.custom_zip = '';
      try {
        localStorage.removeItem('app_tower_custom_zip');
        localStorage.removeItem('app_tower_cached_loc');
      } catch (e) {}
      chrome.storage.local.set({ custom_zip: '' });
      fetchLiveWeather();
    });
  }

  // Search Provider Change
  providerRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      settings.search_provider = radio.value;
      chrome.storage.local.set({ search_provider: settings.search_provider });
      applySettingsToUI();
    });
  });

  if (customSearchUrlInput) {
    customSearchUrlInput.addEventListener('input', () => {
      settings.custom_search_url = customSearchUrlInput.value.trim();
      chrome.storage.local.set({ custom_search_url: settings.custom_search_url });
    });
  }

  // Background Change
  bgRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      settings.bg_type = radio.value;
      chrome.storage.local.set({ bg_type: settings.bg_type });
      applySettingsToUI();
    });
  });

  if (customBgUrlInput) {
    customBgUrlInput.addEventListener('input', () => {
      settings.custom_bg_url = customBgUrlInput.value.trim();
      chrome.storage.local.set({ custom_bg_url: settings.custom_bg_url });
      applySettingsToUI();
    });
  }

  // Sidebar Width Slider
  if (inputSidebarWidth) {
    inputSidebarWidth.addEventListener('input', () => {
      const val = parseInt(inputSidebarWidth.value, 10);
      settings.dock_width = val;
      if (labelSidebarWidth) labelSidebarWidth.textContent = `${val}px`;
      chrome.storage.local.set({ dock_width: val });
    });
  }

  // Sidebar Color Swatches
  colorSwatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      const color = swatch.getAttribute('data-color');
      if (color) {
        settings.dock_color = color;
        chrome.storage.local.set({ dock_color: color });
        applySettingsToUI();
      }
    });
  });

  if (inputCustomColor) {
    inputCustomColor.addEventListener('input', () => {
      const color = inputCustomColor.value;
      settings.dock_color = color;
      chrome.storage.local.set({ dock_color: color });
      applySettingsToUI();
    });
  }

  // Reset Positions Button
  if (modalResetPosBtn) {
    modalResetPosBtn.addEventListener('click', () => {
      settings.clock_pos = { offsetX: DEFAULT_CLOCK_OFFSET.offsetX, offsetY: DEFAULT_CLOCK_OFFSET.offsetY };
      settings.weather_pos = { offsetX: DEFAULT_WEATHER_OFFSET.offsetX, offsetY: DEFAULT_WEATHER_OFFSET.offsetY };
      try {
        localStorage.setItem('app_tower_clock_pos', JSON.stringify(settings.clock_pos));
        localStorage.setItem('app_tower_weather_pos', JSON.stringify(settings.weather_pos));
      } catch (e) {}
      chrome.storage.local.set({
        clock_pos: settings.clock_pos,
        weather_pos: settings.weather_pos
      });
      applySettingsToUI();
    });
  }

  // Exclusions & Backup Handlers
  function setNewtabBackupStatus(text, type) {
    if (!newtabBackupStatus || !newtabBackupStatusText) return;
    if (!text) {
      newtabBackupStatus.style.display = 'none';
      return;
    }
    newtabBackupStatus.style.display = 'flex';
    newtabBackupStatus.className = type === 'error' ? 'zip-status-msg is-error' : 'zip-status-msg is-custom';
    newtabBackupStatusText.textContent = text;
  }

  function addNewtabExclusionRule() {
    if (!inputExcludeRule) return;
    const normalized = normalizeExclusionRule(inputExcludeRule.value);
    if (!normalized) return;
    if (!excludedSites.includes(normalized)) {
      excludedSites = [...excludedSites, normalized];
      chrome.storage.local.set({ excluded_sites: excludedSites });
      renderExclusionsAndBackupMeta();
    }
    inputExcludeRule.value = '';
  }

  if (btnAddExcludeRule) {
    btnAddExcludeRule.addEventListener('click', addNewtabExclusionRule);
  }
  if (inputExcludeRule) {
    inputExcludeRule.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addNewtabExclusionRule();
      }
    });
  }

  function buildNewtabBackupPayload() {
    const extVersion = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
      ? chrome.runtime.getManifest().version
      : '1.24.0';
    return {
      appTowerBackup: true,
      version: extVersion,
      exportedAt: new Date().toISOString(),
      apps: dockApps.map((app) => ({
        id: app.id,
        name: app.name,
        url: app.url,
        isMobile: !!app.isMobile,
        favicon: app.favicon || ''
      })),
      excludedSites: [...excludedSites],
      settings: {
        dock_width: settings.dock_width,
        dock_color: settings.dock_color,
        dock_top: settings.dock_top
      }
    };
  }

  function importAppsInNewtab(rawJson, replaceExisting) {
    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch (e) {
      setNewtabBackupStatus('Invalid JSON format', 'error');
      return;
    }

    const incoming = Array.isArray(parsed)
      ? parsed
      : (parsed && Array.isArray(parsed.apps) ? parsed.apps : null);

    if (!incoming) {
      setNewtabBackupStatus('No apps array found in backup JSON', 'error');
      return;
    }

    const sanitized = [];
    for (let i = 0; i < incoming.length; i++) {
      const item = incoming[i];
      if (!item || typeof item.url !== 'string' || !item.url.trim()) continue;
      let cleanUrl = item.url.trim();
      if (!/^https?:\/\//i.test(cleanUrl)) {
        cleanUrl = 'https://' + cleanUrl;
      }
      let cleanName = typeof item.name === 'string' ? item.name.trim() : '';
      if (!cleanName) {
        try {
          const u = new URL(cleanUrl);
          const part = u.hostname.replace(/^www\./, '').split('.')[0] || 'App';
          cleanName = part.charAt(0).toUpperCase() + part.slice(1);
        } catch (e) {
          cleanName = 'Web App';
        }
      }
      const cleanId = (typeof item.id === 'string' && item.id.trim())
        ? item.id.trim()
        : `app_${Date.now()}_${i}`;
      sanitized.push({
        id: cleanId,
        name: cleanName,
        url: cleanUrl,
        isMobile: !!item.isMobile,
        favicon: typeof item.favicon === 'string' ? item.favicon : ''
      });
    }

    let nextApps = replaceExisting ? [] : [...dockApps];
    let addedCount = 0;
    const needFavicon = [];

    sanitized.forEach((app, idx) => {
      const normKey = `${app.url.replace(/\/+$/, '').toLowerCase()}|${app.isMobile ? 'm' : 'd'}`;
      const exists = nextApps.some(
        (existing) => `${(existing.url || '').replace(/\/+$/, '').toLowerCase()}|${existing.isMobile ? 'm' : 'd'}` === normKey
      );
      if (!exists) {
        let finalId = app.id;
        while (nextApps.some((e) => e.id === finalId)) {
          finalId = `app_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}`;
        }
        const finalApp = { ...app, id: finalId };
        nextApps.push(finalApp);
        addedCount++;
        if (!finalApp.favicon) {
          needFavicon.push(finalApp);
        }
      }
    });

    const savePayload = { dock_apps: nextApps };
    if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.excludedSites)) {
      const mergedRules = Array.from(
        new Set([
          ...(replaceExisting ? [] : excludedSites),
          ...parsed.excludedSites.map((r) => normalizeExclusionRule(r)).filter(Boolean)
        ])
      );
      excludedSites = mergedRules;
      savePayload.excluded_sites = mergedRules;
    }

    dockApps = nextApps;
    chrome.storage.local.set(savePayload, () => {
      renderExclusionsAndBackupMeta();
      if (needFavicon.length > 0) {
        chrome.runtime.sendMessage({ action: 'fetch_favicons_batch', apps: needFavicon });
      }
      setNewtabBackupStatus(
        replaceExisting
          ? `Restored ${nextApps.length} apps successfully`
          : `Imported ${addedCount} new ${addedCount === 1 ? 'app' : 'apps'} (${sanitized.length - addedCount} skipped)`,
        'ok'
      );
    });
  }

  if (btnExportAppsFile) {
    btnExportAppsFile.addEventListener('click', () => {
      const jsonStr = JSON.stringify(buildNewtabBackupPayload(), null, 2);
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename = `app-tower-apps-${dateStr}.json`;
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNewtabBackupStatus(`Exported ${dockApps.length} apps to ${filename}`, 'ok');
    });
  }

  if (btnCopyAppsJson) {
    btnCopyAppsJson.addEventListener('click', async () => {
      const jsonStr = JSON.stringify(buildNewtabBackupPayload(), null, 2);
      try {
        await navigator.clipboard.writeText(jsonStr);
        setNewtabBackupStatus(`Copied backup JSON (${dockApps.length} apps) to clipboard`, 'ok');
      } catch (e) {
        if (newtabPasteContainer && textareaPasteJson) {
          newtabPasteContainer.style.display = 'flex';
          textareaPasteJson.value = jsonStr;
          textareaPasteJson.select();
          setNewtabBackupStatus('Select and copy the JSON above', 'ok');
        }
      }
    });
  }

  if (btnImportAppsFile && inputImportAppsFile) {
    btnImportAppsFile.addEventListener('click', () => {
      inputImportAppsFile.value = '';
      inputImportAppsFile.click();
    });
    inputImportAppsFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        importAppsInNewtab(text, !!(checkReplaceApps && checkReplaceApps.checked));
      };
      reader.readAsText(file);
    });
  }

  if (btnTogglePasteJson && newtabPasteContainer) {
    btnTogglePasteJson.addEventListener('click', () => {
      const isHidden = newtabPasteContainer.style.display === 'none';
      newtabPasteContainer.style.display = isHidden ? 'flex' : 'none';
      if (isHidden && textareaPasteJson) {
        textareaPasteJson.focus();
      }
    });
  }

  if (btnImportPastedJson && textareaPasteJson) {
    btnImportPastedJson.addEventListener('click', () => {
      const text = textareaPasteJson.value.trim();
      if (!text) {
        setNewtabBackupStatus('Paste backup JSON before importing', 'error');
        return;
      }
      importAppsInNewtab(text, !!(checkReplaceApps && checkReplaceApps.checked));
    });
  }

  // Listen for storage changes across tabs
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') {
      let shouldReapply = false;
      let shouldRefetchWeather = false;
      for (const [key, change] of Object.entries(changes)) {
        if (key === 'dock_apps') {
          dockApps = Array.isArray(change.newValue) ? change.newValue : [];
          shouldReapply = true;
        }
        if (key === 'excluded_sites') {
          excludedSites = Array.isArray(change.newValue) ? change.newValue : [];
          shouldReapply = true;
        }
        if (key in settings) {
          settings[key] = change.newValue;
          shouldReapply = true;
          if (key === 'clock_pos' || key === 'weather_pos') {
            try {
              if (change.newValue) {
                localStorage.setItem('app_tower_' + key, JSON.stringify(change.newValue));
              } else {
                localStorage.removeItem('app_tower_' + key);
              }
            } catch (e) {}
          }
          if (key === 'custom_zip') {
            try {
              if (change.newValue) {
                localStorage.setItem('app_tower_custom_zip', change.newValue);
              } else {
                localStorage.removeItem('app_tower_custom_zip');
                localStorage.removeItem('app_tower_cached_loc');
              }
            } catch (e) {}
            shouldRefetchWeather = true;
          }
        }
      }
      if (shouldReapply) {
        applySettingsToUI();
      }
      if (shouldRefetchWeather) {
        fetchLiveWeather();
      }
    }
  });

  // Initialize
  loadSettings();
})();
