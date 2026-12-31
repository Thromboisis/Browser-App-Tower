/**
 * App Tower - Chrome Extension Content Script (Manifest V3)
 * Universal Floating Rail on the right edge (leaves host page DOM completely untouched).
 * Zero layout shifts, zero margin manipulation, zero DOM element interference.
 * Launches frameless companion windows adjacent to the floating rail with per-app size/location memory.
 * Excludes the sidebar from companion app windows created by App Tower.
 * Features an isolated movable Add/Edit App modal positioned to the left of the rail (no page blur).
 * Supports Mobile vs Desktop User-Agent layout switching with tab refresh.
 */

(function () {
  'use strict';

  // Prevent multiple controller registrations in same frame
  if (window.__appTowerControllerLoaded) {
    return;
  }
  window.__appTowerControllerLoaded = true;

  let excludedSites = [];
  let isCompanionWindow = false;
  let dockController = null;
  let excludedPillTimer = null;

  function isHttpPage() {
    return /^https?:$/i.test(window.location.protocol);
  }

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

  function getCurrentDomainRule() {
    if (!isHttpPage()) return '';
    return window.location.hostname.toLowerCase().replace(/^www\./, '');
  }

  function getCurrentPageRule() {
    if (!isHttpPage()) return '';
    const host = window.location.hostname.toLowerCase().replace(/^www\./, '');
    const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    return host + cleanPath;
  }

  function doesRuleMatchUrl(rawRule, rawUrl) {
    if (!isHttpPage() || !rawUrl) return false;
    const rule = normalizeExclusionRule(rawRule);
    if (!rule) return false;

    try {
      const parsed = new URL(rawUrl);
      if (!/^https?:$/i.test(parsed.protocol)) return false;
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      const cleanPath = (parsed.pathname || '/').replace(/\/+$/, '') || '/';
      const fullNoQuery = (host + cleanPath).toLowerCase();
      const fullWithQuery = (host + cleanPath + (parsed.search || '')).toLowerCase();

      if (!rule.includes('/')) {
        return host === rule || host.endsWith('.' + rule);
      }

      if (rule.endsWith('*')) {
        const prefix = rule.slice(0, -1);
        return fullNoQuery.startsWith(prefix) || fullWithQuery.startsWith(prefix);
      }

      if (rule.includes('?')) {
        return fullWithQuery === rule;
      }

      return fullNoQuery === rule;
    } catch (e) {
      return false;
    }
  }

  function isUrlExcluded(rawUrl, rules) {
    if (!isHttpPage() || !Array.isArray(rules) || rules.length === 0) return false;
    return rules.some((rule) => doesRuleMatchUrl(rule, rawUrl));
  }

  function removeExcludedPill() {
    if (excludedPillTimer) {
      clearTimeout(excludedPillTimer);
      excludedPillTimer = null;
    }
    const existingPill = document.getElementById('app-tower-excluded-pill');
    if (existingPill) existingPill.remove();
  }

  function showExcludedPill() {
    removeExcludedPill();
    const pillHost = document.createElement('div');
    pillHost.id = 'app-tower-excluded-pill';
    pillHost.style.position = 'fixed';
    pillHost.style.bottom = '18px';
    pillHost.style.right = '18px';
    pillHost.style.zIndex = '2147483647';
    pillHost.style.pointerEvents = 'auto';
    (document.body || document.documentElement).appendChild(pillHost);

    const pillShadow = pillHost.attachShadow({ mode: 'open' });
    const pillStyle = document.createElement('style');
    pillStyle.textContent = `
      .pill {
        display: flex;
        align-items: center;
        gap: 10px;
        background: #161922;
        color: #f8fafc;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 10px;
        padding: 8px 12px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
      }
      .pill-label {
        color: #cbd5e1;
      }
      .pill-btn {
        background: #3b82f6;
        color: #ffffff;
        border: none;
        border-radius: 6px;
        padding: 5px 10px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .pill-btn:hover {
        background: #2563eb;
      }
      .pill-close {
        background: transparent;
        border: none;
        color: #94a3b8;
        cursor: pointer;
        font-size: 14px;
        line-height: 1;
        padding: 2px 4px;
      }
      .pill-close:hover {
        color: #ffffff;
      }
    `;
    const pillWrap = document.createElement('div');
    pillWrap.className = 'pill';
    pillWrap.innerHTML = `
      <span class="pill-label">App Tower is excluded on this page</span>
      <button type="button" class="pill-btn" id="btn-restore-site">Restore Here</button>
      <button type="button" class="pill-close" id="btn-close-pill" title="Dismiss">&times;</button>
    `;

    pillShadow.appendChild(pillStyle);
    pillShadow.appendChild(pillWrap);

    const restoreBtn = pillShadow.getElementById('btn-restore-site');
    const closeBtn = pillShadow.getElementById('btn-close-pill');

    if (restoreBtn) {
      restoreBtn.addEventListener('click', () => {
        const nextRules = excludedSites.filter((rule) => !doesRuleMatchUrl(rule, window.location.href));
        excludedSites = nextRules;
        try {
          sessionStorage.setItem('app_tower_tab_collapsed', 'false');
        } catch (e) {}
        removeExcludedPill();
        chrome.storage.local.set({ excluded_sites: nextRules }, () => {
          syncDockPresence();
        });
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', removeExcludedPill);
    }

    excludedPillTimer = setTimeout(removeExcludedPill, 6000);
  }

  function syncDockPresence() {
    if (isCompanionWindow) return;
    const blocked = isUrlExcluded(window.location.href, excludedSites);
    if (blocked) {
      if (dockController) {
        dockController.destroy();
        dockController = null;
      }
    } else {
      removeExcludedPill();
      if (!dockController) {
        dockController = initAppTowerDock();
      }
    }
  }

  function bootstrapController() {
    chrome.storage.local.get(['excluded_sites'], (data) => {
      if (Array.isArray(data && data.excluded_sites)) {
        excludedSites = data.excluded_sites;
      }
      syncDockPresence();
    });
  }

  // Persistent message & storage listeners (work even when page is excluded)
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.action === 'toggle_dock' && isUrlExcluded(window.location.href, excludedSites)) {
      showExcludedPill();
      sendResponse({ visible: false, excluded: true });
      return true;
    }
    if (dockController && dockController.onMessage) {
      return dockController.onMessage(message, sender, sendResponse);
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    if (changes.excluded_sites) {
      excludedSites = Array.isArray(changes.excluded_sites.newValue) ? changes.excluded_sites.newValue : [];
      syncDockPresence();
    }
    if (dockController && dockController.onStorageChanges) {
      dockController.onStorageChanges(changes);
    }
  });

  // Check if current window is a companion app window created by App Tower
  // App windows created from clicking a sidebar icon should NOT have a sidebar inside them!
  chrome.runtime.sendMessage({ action: 'check_is_companion_window' }, (response) => {
    if (chrome.runtime.lastError) {
      bootstrapController();
      return;
    }
    if (response && response.isCompanion) {
      isCompanionWindow = true;
      console.log('[App Tower] Companion app window detected - sidebar rail is excluded.');
      return;
    }
    bootstrapController();
  });

  function initAppTowerDock() {
    const existingRoot = document.getElementById('app-tower-root');
    if (existingRoot) {
      existingRoot.remove();
    }

    // 1. Independent tab-specific collapse state (stored in sessionStorage per browser tab)
    // Default is COLLAPSED: opens only on tabs where user explicitly clicks the toolbar icon or edge pull-tab
    let isTabCollapsed = true;
    try {
      const stored = sessionStorage.getItem('app_tower_tab_collapsed');
      if (stored === 'false') {
        isTabCollapsed = false;
      } else {
        isTabCollapsed = true;
      }
    } catch (e) {
      isTabCollapsed = true;
    }
    let isDockVisible = !isTabCollapsed;
    let currentDockWidth = 44;
    let currentDockColor = '#12141a';
    let newTabOverrideEnabled = false;
    let cachedFavicons = {};
    let dockTop = 100;
    try {
      const storedTop = sessionStorage.getItem('app_tower_dock_top');
      if (storedTop !== null) {
        dockTop = parseInt(storedTop, 10) || 100;
      }
    } catch (e) {}

    function clampAndApplyDockTop(newTop = dockTop) {
      if (!dock) return;
      const barHeight = dock.offsetHeight || 180;
      const minTop = 8;
      const maxTop = Math.max(minTop, window.innerHeight - barHeight - 8);
      dockTop = Math.max(minTop, Math.min(maxTop, Math.round(newTop)));
      dock.style.top = `${dockTop}px`;
      if (edgeTab) {
        const centerY = dockTop + (barHeight / 2);
        edgeTab.style.setProperty('top', `${centerY}px`, 'important');
      }
    }

    function updateDockStyles() {
      if (host) {
        host.style.setProperty('--dock-width', `${currentDockWidth}px`);
        host.style.setProperty('--bg-primary', currentDockColor);
      }
      if (dock) {
        dock.style.setProperty('--dock-width', `${currentDockWidth}px`);
        dock.style.setProperty('--bg-primary', currentDockColor);
        dock.style.background = currentDockColor;
      }
      if (edgeTab) {
        edgeTab.style.setProperty('--bg-primary', currentDockColor);
        edgeTab.style.background = currentDockColor;
      }
    }

    // 2. Create Host Container with Isolated Shadow DOM (Leaves host DOM 100% untouched)
    const host = document.createElement('div');
    host.id = 'app-tower-root';
    host.style.position = 'fixed';
    host.style.top = '0';
    host.style.left = '0';
    host.style.width = '100vw';
    host.style.height = '100vh';
    host.style.pointerEvents = 'none';
    host.style.zIndex = '2147483645';
    (document.body || document.documentElement).appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    // Sleek Edge Pull Tab when rail is collapsed (centered on sidebar, draggable vertically)
    const edgeTab = document.createElement('div');
    edgeTab.className = 'app-tower-edge-tab' + (isDockVisible ? ' hidden' : '');
    edgeTab.id = 'app-tower-edge-tab';
    edgeTab.title = 'App Tower Tab (Click to expand, drag vertically to slide)';
    edgeTab.innerHTML = `
      <div class="edge-tab-grip">
        <span></span>
        <span></span>
      </div>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="15 18 9 12 15 6"></polyline>
      </svg>
    `;

    let isDraggingTab = false;
    let tabDragStartY = 0;
    let tabDragStartTop = 0;
    let hasDraggedTab = false;

    function onTabDragStart(e) {
      if (e.button !== 0) return;
      isDraggingTab = true;
      hasDraggedTab = false;
      tabDragStartY = e.clientY;
      tabDragStartTop = dockTop;
      edgeTab.classList.add('dragging');

      window.addEventListener('mousemove', onTabDragMove, { passive: false });
      window.addEventListener('mouseup', onTabDragEnd);
      e.preventDefault();
      e.stopPropagation();
    }

    function onTabDragMove(e) {
      if (!isDraggingTab) return;
      const deltaY = e.clientY - tabDragStartY;
      if (Math.abs(deltaY) > 3) {
        hasDraggedTab = true;
      }
      clampAndApplyDockTop(tabDragStartTop + deltaY);
      e.preventDefault();
    }

    function onTabDragEnd() {
      if (!isDraggingTab) return;
      isDraggingTab = false;
      edgeTab.classList.remove('dragging');
      window.removeEventListener('mousemove', onTabDragMove);
      window.removeEventListener('mouseup', onTabDragEnd);

      try {
        sessionStorage.setItem('app_tower_dock_top', String(dockTop));
      } catch (e) {}
      chrome.storage.local.set({ dock_top: dockTop });
    }

    edgeTab.addEventListener('mousedown', onTabDragStart);
    edgeTab.addEventListener('click', (e) => {
      e.stopPropagation();
      if (hasDraggedTab) {
        hasDraggedTab = false;
        return;
      }
      setDockCollapsed(false);
    });
    shadow.appendChild(edgeTab);

    // 3. Inject CSS Styles Directly into Shadow DOM
    const styleTag = document.createElement('style');
    styleTag.textContent = `
      :host {
        --dock-width: 44px;
        --bg-primary: #12141a;
        --bg-hover: #1e222d;
        --bg-active: #252b3b;
        --accent-blue: #3b82f6;
        --border-subtle: rgba(255, 255, 255, 0.08);
        --text-primary: #f8fafc;
        --text-muted: #94a3b8;
        all: initial;
      }

      .app-tower-dock {
        pointer-events: auto !important;
        position: fixed !important;
        top: 100px;
        right: 0 !important;
        width: var(--dock-width) !important;
        height: auto !important;
        max-height: calc(100vh - 24px) !important;
        background: var(--bg-primary) !important;
        border: 1px solid var(--border-subtle) !important;
        border-right: none !important;
        border-radius: 12px 0 0 12px !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: flex-start !important;
        padding: 6px 0 10px 0 !important;
        z-index: 2147483645 !important;
        box-sizing: border-box !important;
        user-select: none !important;
        -webkit-font-smoothing: antialiased;
        box-shadow: none !important;
        filter: none !important;
        will-change: transform, top;
        transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease !important;
      }

      .app-tower-dock.collapsed {
        transform: translateX(100%) !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }

      .app-tower-dock.dragging {
        transition: none !important;
        cursor: grabbing !important;
        user-select: none !important;
      }

      .dock-drag-handle {
        width: 28px !important;
        height: 12px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: grab !important;
        cursor: ns-resize !important;
        color: var(--text-muted, #94a3b8) !important;
        opacity: 0.65 !important;
        transition: opacity 0.15s ease, color 0.15s ease !important;
        margin-bottom: 2px !important;
        touch-action: none !important;
        user-select: none !important;
      }

      .dock-drag-handle:hover,
      .app-tower-dock.dragging .dock-drag-handle {
        opacity: 1 !important;
        color: #38bdf8 !important;
      }

      .dock-drag-handle:active,
      .app-tower-dock.dragging .dock-drag-handle {
        cursor: grabbing !important;
      }

      .dock-drag-edge {
        position: absolute !important;
        top: 0 !important;
        left: 0 !important;
        width: 8px !important;
        height: 100% !important;
        cursor: ns-resize !important;
        z-index: 2 !important;
      }

      .app-tower-edge-tab {
        position: fixed !important;
        right: 0 !important;
        transform: translateY(-50%) !important;
        width: 14px !important;
        height: 56px !important;
        background: var(--bg-primary, #12141a) !important;
        border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.12)) !important;
        border-right: none !important;
        border-radius: 8px 0 0 8px !important;
        box-shadow: none !important;
        filter: none !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 3px !important;
        cursor: grab !important;
        z-index: 2147483644 !important;
        pointer-events: auto !important;
        transition: width 0.18s ease, background 0.18s ease, opacity 0.22s ease, border-color 0.18s ease !important;
        color: var(--text-muted, #94a3b8) !important;
        user-select: none !important;
      }

      .app-tower-edge-tab:hover {
        width: 22px !important;
        background: var(--bg-hover, #1e222d) !important;
        color: #38bdf8 !important;
        border-color: rgba(56, 189, 248, 0.4) !important;
        box-shadow: none !important;
      }

      .app-tower-edge-tab.dragging {
        cursor: grabbing !important;
        width: 22px !important;
        background: #1e222d !important;
        border-color: rgba(56, 189, 248, 0.6) !important;
        transition: none !important;
      }

      .app-tower-edge-tab.hidden {
        opacity: 0 !important;
        pointer-events: none !important;
        transform: translateY(-50%) translateX(100%) !important;
      }

      .edge-tab-grip {
        display: flex !important;
        flex-direction: column !important;
        gap: 2px !important;
        align-items: center !important;
        opacity: 0.6 !important;
      }

      .edge-tab-grip span {
        width: 3px !important;
        height: 3px !important;
        border-radius: 50% !important;
        background-color: currentColor !important;
      }

      .app-tower-edge-tab:hover .edge-tab-grip {
        opacity: 1 !important;
      }

      .app-tower-edge-tab svg {
        width: 11px !important;
        height: 11px !important;
        transition: transform 0.15s ease !important;
      }

      .app-tower-edge-tab:hover svg {
        transform: translateX(-1px) !important;
      }

      .dock-header {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        width: 100% !important;
        margin-bottom: 4px !important;
        gap: 2px !important;
      }

      .dock-collapse-btn {
        background: transparent !important;
        border: none !important;
        color: var(--text-muted, #94a3b8) !important;
        width: 26px !important;
        height: 24px !important;
        border-radius: 6px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        cursor: pointer !important;
        transition: background 0.15s ease, color 0.15s ease !important;
        padding: 0 !important;
        outline: none !important;
      }

      .dock-collapse-btn:hover {
        background: var(--bg-hover, #1e222d) !important;
        color: var(--text-primary, #f8fafc) !important;
      }

      .dock-section {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        width: 100% !important;
        gap: 8px !important;
      }

      .dock-btn {
        background: transparent;
        border: none;
        color: var(--text-muted);
        width: 32px;
        height: 32px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: default !important;
        transition: background 0.15s ease, color 0.15s ease, transform 0.1s ease;
        position: relative;
        padding: 0;
        outline: none;
        flex-shrink: 0;
      }

      .dock-btn svg {
        width: 18px;
        height: 18px;
        transition: transform 0.15s ease;
      }

      .dock-btn:hover {
        background: var(--bg-hover);
        color: var(--text-primary);
        cursor: default !important;
      }

      .dock-btn[draggable="true"] {
        cursor: default !important;
      }

      .dock-btn.dragging {
        opacity: 0.35 !important;
        transform: scale(0.92) !important;
        cursor: grabbing !important;
      }

      /* Placeholder dotted square indicating drop target destination */
      .dock-drop-placeholder {
        width: 36px;
        height: 36px;
        margin: 3px 0;
        border-radius: 8px;
        border: 2px dotted #60a5fa;
        background: rgba(59, 130, 246, 0.16);
        box-shadow: 0 0 12px rgba(59, 130, 246, 0.35);
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        animation: dock-placeholder-pulse 1.4s ease-in-out infinite;
        flex-shrink: 0;
        cursor: default !important;
      }

      .dock-drop-placeholder::after {
        content: '';
        width: 14px;
        height: 14px;
        border: 1.5px dotted rgba(147, 197, 253, 0.75);
        border-radius: 4px;
        box-sizing: border-box;
      }

      @keyframes dock-placeholder-pulse {
        0%, 100% { opacity: 0.95; transform: scale(1); }
        50% { opacity: 0.6; transform: scale(0.96); }
      }

      .dock-divider {
        width: 22px;
        height: 1px;
        background: var(--border-subtle);
        margin: 6px 0;
      }

      /* Clean pure white plus symbol button with no background */
      .dock-btn-add {
        background: transparent !important;
        border: none !important;
        color: #ffffff !important;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: default !important;
        padding: 0;
        outline: none;
        position: relative !important;
        transition: transform 0.15s ease, opacity 0.15s ease;
      }

      .dock-btn-add:hover {
        opacity: 0.85;
        transform: scale(1.12);
        cursor: default !important;
      }

      .dock-btn-add svg {
        width: 20px;
        height: 20px;
        stroke: #ffffff;
        stroke-width: 2.2;
      }

      /* Clean gear settings button */
      .dock-btn-settings {
        background: transparent !important;
        border: none !important;
        color: var(--text-muted) !important;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: default !important;
        padding: 0;
        outline: none;
        position: relative !important;
        transition: color 0.15s ease, background 0.15s ease;
      }

      .dock-btn-settings:hover {
        background: var(--bg-hover) !important;
        color: var(--text-primary) !important;
        cursor: default !important;
      }

      .dock-btn-settings svg {
        width: 17px;
        height: 17px;
        transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .dock-btn-settings:hover svg {
        transform: rotate(35deg);
      }

      /* Hover Tooltips - Appears instantly to the left of the button, perfectly horizontal */
      .dock-btn::before,
      .dock-btn-settings::before,
      .dock-btn-add::before {
        content: attr(data-tooltip);
        position: absolute;
        right: calc(100% + 8px);
        top: 50%;
        transform: translateY(-50%) translateX(4px);
        background: #1e222d;
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 11px;
        font-weight: 500;
        padding: 4px 8px;
        border-radius: 6px;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.15s ease, transform 0.15s ease;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.08);
        z-index: 2147483647;
      }

      .dock-btn:hover::before,
      .dock-btn-settings:hover::before,
      .dock-btn-add:hover::before {
        opacity: 1;
        transform: translateY(-50%) translateX(0);
      }

      /* Custom Context Menu */
      .dock-context-menu {
        pointer-events: auto !important;
        position: fixed !important;
        right: 48px !important;
        width: 190px !important;
        background: #181b24 !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
        border-radius: 10px !important;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5) !important;
        padding: 6px !important;
        z-index: 2147483646 !important;
        display: none !important;
        flex-direction: column !important;
        gap: 2px !important;
        user-select: none !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
      }

      .dock-context-menu.open {
        display: flex !important;
      }

      .context-menu-header {
        padding: 6px 8px 4px 8px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        margin-bottom: 4px;
      }

      .context-menu-title {
        font-size: 11px;
        font-weight: 600;
        color: #94a3b8;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .context-menu-badge {
        font-size: 9.5px;
        font-weight: 600;
        padding: 2px 5px;
        border-radius: 4px;
      }

      .context-menu-item {
        background: transparent;
        border: none;
        color: #e2e8f0;
        padding: 7px 10px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 8px;
        transition: background 0.12s ease, color 0.12s ease;
      }

      .context-menu-item:hover {
        background: #252b3b;
        color: #ffffff;
      }

      .context-menu-item.danger:hover {
        background: rgba(239, 68, 68, 0.15);
        color: #f87171;
      }

      .context-menu-item svg {
        width: 14px;
        height: 14px;
        flex-shrink: 0;
      }

      /* Non-blurring Transparent Backdrop for Modal */
      .app-modal-backdrop {
        pointer-events: auto !important;
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        background: transparent !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        z-index: 2147483646 !important;
        display: none !important;
      }

      .app-modal-backdrop.open {
        display: block !important;
      }

      /* Floating Movable Modal positioned beside sidebar dock */
      .app-modal-card {
        pointer-events: auto !important;
        position: fixed !important;
        right: 56px !important;
        top: 70px !important;
        width: 375px !important;
        max-width: calc(100vw - 70px) !important;
        background: #161922 !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        border-radius: 14px !important;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.05) !important;
        padding: 16px !important;
        z-index: 2147483647 !important;
        display: none !important;
        flex-direction: column !important;
        gap: 14px !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        color: #f8fafc !important;
        box-sizing: border-box !important;
        animation: modalSlideIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) !important;
      }

      .app-modal-card.open {
        display: flex !important;
      }

      .app-modal-card.dragging {
        user-select: none !important;
        box-shadow: 0 20px 48px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(59, 130, 246, 0.5) !important;
      }

      @keyframes modalSlideIn {
        from {
          opacity: 0;
          transform: translateX(10px) scale(0.98);
        }
        to {
          opacity: 1;
          transform: translateX(0) scale(1);
        }
      }

      .modal-drag-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        padding-bottom: 10px;
        cursor: move;
        user-select: none;
      }

      .modal-title-group {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .modal-drag-handle {
        color: #64748b;
        display: flex;
        align-items: center;
      }

      .modal-title {
        font-size: 13.5px;
        font-weight: 600;
        color: #f8fafc;
        margin: 0;
      }

      .modal-close-btn {
        background: transparent;
        border: none;
        color: #94a3b8;
        cursor: pointer;
        padding: 4px;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.12s ease, color 0.12s ease;
      }

      .modal-close-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #f8fafc;
      }

      .modal-form {
        display: flex;
        flex-direction: column;
        gap: 13px;
      }

      .input-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .input-label {
        font-size: 11px;
        font-weight: 600;
        color: #94a3b8;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .text-input {
        background: #0f1117;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 8px;
        padding: 8px 12px;
        font-size: 12.5px;
        color: #f8fafc;
        outline: none;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
        width: 100%;
        box-sizing: border-box;
      }

      .text-input:focus {
        border-color: #3b82f6;
        box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.25);
      }

      /* View Mode Slider / Segmented Switch */
      .view-mode-container {
        display: flex;
        flex-direction: column;
        gap: 7px;
        background: rgba(0, 0, 0, 0.28);
        border: 1px solid rgba(255, 255, 255, 0.08);
        padding: 10px 12px;
        border-radius: 10px;
      }

      .view-mode-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .view-mode-label {
        font-size: 11.5px;
        font-weight: 600;
        color: #e2e8f0;
      }

      .view-mode-badge {
        font-size: 10.5px;
        font-weight: 600;
        color: #60a5fa;
        padding: 2px 6px;
        border-radius: 4px;
        background: rgba(59, 130, 246, 0.15);
      }

      .slider-switch-track {
        display: flex;
        background: #0d0f14;
        border-radius: 8px;
        padding: 3px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        gap: 4px;
      }

      .slider-switch-btn {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 6px 10px;
        background: transparent;
        border: none;
        border-radius: 6px;
        color: #94a3b8;
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
      }

      .slider-switch-btn svg {
        width: 14px;
        height: 14px;
      }

      .slider-switch-btn.active {
        background: #252b3b;
        color: #ffffff;
        font-weight: 600;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
      }

      .slider-switch-btn.active.mobile {
        background: #10b981;
        color: #ffffff;
      }

      .view-mode-desc {
        font-size: 10.5px;
        color: #94a3b8;
        line-height: 1.4;
        margin: 0;
      }

      /* Red warning text underneath the slider when mode is toggled */
      .view-mode-warning {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 500;
        color: #f87171;
        background: rgba(239, 68, 68, 0.12);
        border: 1px solid rgba(239, 68, 68, 0.25);
        padding: 6px 8px;
        border-radius: 6px;
        line-height: 1.35;
        margin-top: 2px;
      }

      .view-mode-warning svg {
        flex-shrink: 0;
      }

      .modal-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 4px;
      }

      .btn-secondary {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #cbd5e1;
        padding: 7px 14px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.12s ease;
      }

      .btn-secondary:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #ffffff;
      }

      .btn-primary {
        background: #3b82f6;
        border: none;
        color: #ffffff;
        padding: 7px 16px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.12s ease, opacity 0.12s ease;
      }

      .btn-primary:hover:not(:disabled):not(.disabled) {
        background: #2563eb;
      }

      .btn-primary:disabled,
      .btn-primary.disabled {
        background: rgba(255, 255, 255, 0.08) !important;
        color: #64748b !important;
        border: 1px solid rgba(255, 255, 255, 0.06) !important;
        cursor: not-allowed !important;
        pointer-events: none !important;
        box-shadow: none !important;
      }

      /* Floating Toast Alert */
      .dock-toast {
        pointer-events: none !important;
        position: fixed !important;
        right: 56px !important;
        background: #1e222d !important;
        border: 1px solid rgba(255, 255, 255, 0.15) !important;
        color: #f8fafc !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        font-size: 11.5px !important;
        font-weight: 600 !important;
        padding: 6px 12px !important;
        border-radius: 8px !important;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5) !important;
        z-index: 2147483647 !important;
        opacity: 0 !important;
        transform: translateY(4px) !important;
        transition: opacity 0.18s ease, transform 0.18s ease !important;
      }

      .dock-toast.show {
        opacity: 1 !important;
        transform: translateY(0) !important;
      }

      /* Extension Settings Card */
      .settings-modal-card {
        pointer-events: auto !important;
        position: fixed !important;
        right: 56px !important;
        bottom: 24px !important;
        width: 375px !important;
        max-width: calc(100vw - 70px) !important;
        max-height: calc(100vh - 48px) !important;
        overflow-y: auto !important;
        background: #161922 !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        border-radius: 14px !important;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.05) !important;
        padding: 16px !important;
        z-index: 2147483647 !important;
        display: none !important;
        flex-direction: column !important;
        gap: 14px !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        color: #f8fafc !important;
        box-sizing: border-box !important;
        animation: modalSlideIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) !important;
      }

      .settings-modal-card.open {
        display: flex !important;
      }

      .settings-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }

      .settings-section-block {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding-bottom: 12px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      .settings-section-block:last-of-type {
        border-bottom: none;
        padding-bottom: 0;
      }

      .settings-label {
        font-size: 12px;
        font-weight: 600;
        color: #f1f5f9;
      }

      .settings-subtext {
        font-size: 11px;
        color: #94a3b8;
        line-height: 1.35;
      }

      .settings-toggle-switch {
        position: relative;
        display: inline-block;
        width: 40px;
        height: 22px;
        flex-shrink: 0;
      }

      .settings-toggle-switch input {
        opacity: 0;
        width: 0;
        height: 0;
      }

      .settings-slider-round {
        position: absolute;
        cursor: pointer;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: #334155;
        transition: 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        border-radius: 22px;
      }

      .settings-slider-round:before {
        position: absolute;
        content: "";
        height: 16px;
        width: 16px;
        left: 3px;
        bottom: 3px;
        background-color: white;
        transition: 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        border-radius: 50%;
      }

      .settings-toggle-switch input:checked + .settings-slider-round {
        background-color: #3b82f6;
      }

      .settings-toggle-switch input:checked + .settings-slider-round:before {
        transform: translateX(18px);
      }

      .settings-color-swatches {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 6px;
      }

      .settings-swatch {
        width: 24px;
        height: 24px;
        border-radius: 6px;
        border: 2px solid rgba(255, 255, 255, 0.15);
        cursor: pointer;
        transition: transform 0.15s ease, border-color 0.15s ease;
        padding: 0;
        outline: none;
      }

      .settings-swatch:hover {
        transform: scale(1.1);
        border-color: rgba(255, 255, 255, 0.4);
      }

      .settings-swatch.active {
        border-color: #60a5fa;
        transform: scale(1.15);
        box-shadow: 0 0 8px rgba(96, 165, 250, 0.5);
      }

      .settings-btn-row {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 2px;
      }

      .settings-btn-compact {
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #e2e8f0;
        border-radius: 7px;
        padding: 5px 9px;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
      }

      .settings-btn-compact:hover {
        background: rgba(59, 130, 246, 0.18);
        border-color: rgba(59, 130, 246, 0.45);
        color: #ffffff;
      }

      .settings-btn-compact.accent {
        background: rgba(59, 130, 246, 0.2);
        border-color: rgba(59, 130, 246, 0.45);
        color: #93c5fd;
        font-weight: 600;
      }

      .settings-btn-compact.danger {
        color: #fca5a5;
        border-color: rgba(239, 68, 68, 0.25);
        background: rgba(239, 68, 68, 0.08);
      }

      .settings-btn-compact.danger:hover {
        background: rgba(239, 68, 68, 0.2);
        border-color: rgba(239, 68, 68, 0.5);
        color: #fecaca;
      }

      .settings-input-row {
        display: flex;
        gap: 6px;
        align-items: center;
      }

      .settings-text-input {
        flex: 1;
        min-width: 0;
        background: #0f1117;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 7px;
        padding: 6px 9px;
        font-size: 11.5px;
        color: #f8fafc;
        outline: none;
        box-sizing: border-box;
      }

      .settings-text-input:focus {
        border-color: #3b82f6;
      }

      .exclusion-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
        max-height: 105px;
        overflow-y: auto;
        margin-top: 2px;
      }

      .exclusion-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        background: rgba(0, 0, 0, 0.28);
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 6px;
        padding: 4px 8px;
        font-size: 11px;
      }

      .exclusion-tag {
        font-size: 9.5px;
        font-weight: 600;
        text-transform: uppercase;
        padding: 1px 5px;
        border-radius: 4px;
        background: rgba(255, 255, 255, 0.08);
        color: #94a3b8;
        flex-shrink: 0;
      }

      .exclusion-pattern {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: #e2e8f0;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      }

      .exclusion-remove-btn {
        background: transparent;
        border: none;
        color: #94a3b8;
        cursor: pointer;
        font-size: 14px;
        line-height: 1;
        padding: 0 3px;
        flex-shrink: 0;
      }

      .exclusion-remove-btn:hover {
        color: #f87171;
      }

      .exclusion-empty {
        font-size: 11px;
        color: #64748b;
        font-style: italic;
        padding: 2px 0;
      }

      .backup-paste-box {
        display: none;
        flex-direction: column;
        gap: 6px;
        margin-top: 4px;
      }

      .backup-paste-box.open {
        display: flex;
      }

      .backup-textarea {
        width: 100%;
        min-height: 68px;
        resize: vertical;
        background: #0f1117;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 7px;
        padding: 6px 8px;
        font-size: 10.5px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        color: #f8fafc;
        outline: none;
        box-sizing: border-box;
      }

      .backup-textarea:focus {
        border-color: #3b82f6;
      }

      .backup-checkbox-row {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        color: #cbd5e1;
        cursor: pointer;
        user-select: none;
      }

      .backup-status {
        font-size: 11px;
        color: #34d399;
        min-height: 14px;
      }

      .backup-status.error {
        color: #f87171;
      }
    `;
    shadow.appendChild(styleTag);

    // 4. Default Applications (Clean slate: starts with zero apps)
    let currentApps = [];

    let activeAppWindows = {};

    // 5. Build Sidebar Dock Element
    const dock = document.createElement('div');
    dock.className = 'app-tower-dock' + (isDockVisible ? '' : ' collapsed');
    dock.id = 'app-tower-dock';

    dock.innerHTML = `
      <div class="dock-drag-edge" id="dock-drag-edge" title="Drag edge to slide up/down"></div>
      <div class="dock-drag-handle" id="dock-drag-handle" title="Drag to slide up/down">
        <svg viewBox="0 0 24 10" width="18" height="8" fill="currentColor">
          <circle cx="5" cy="5" r="1.5"></circle>
          <circle cx="12" cy="5" r="1.5"></circle>
          <circle cx="19" cy="5" r="1.5"></circle>
        </svg>
      </div>
      <div class="dock-header">
        <button class="dock-collapse-btn" id="btn-collapse-dock" data-tooltip="Collapse Floating Rail" title="Collapse Floating Rail">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>
      <div class="dock-section" id="app-list-container">
        <!-- App buttons dynamically injected here -->
      </div>
      <div class="dock-divider"></div>
      <div class="dock-section">
        <!-- Clean pure white plus symbol button with no background -->
        <button class="dock-btn-add" id="btn-add-app" data-tooltip="Add App to Sidebar" title="Add App to Sidebar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
        </button>
        <!-- Gear settings button for Sidebar Width, Color, New Tab Override -->
        <button class="dock-btn-settings" id="btn-dock-settings" data-tooltip="Sidebar & Tab Settings" title="Sidebar & Tab Settings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
        </button>
      </div>
    `;

    const appListContainer = dock.querySelector('#app-list-container');
    const btnAddApp = dock.querySelector('#btn-add-app');
    const btnDockSettings = dock.querySelector('#btn-dock-settings');
    const btnCollapseDock = dock.querySelector('#btn-collapse-dock');
    if (btnCollapseDock) {
      btnCollapseDock.addEventListener('click', (e) => {
        e.stopPropagation();
        setDockCollapsed(true);
      });
    }

    const dragHandle = dock.querySelector('#dock-drag-handle');
    const dragEdge = dock.querySelector('#dock-drag-edge');

    let isDraggingDock = false;
    let dockDragStartY = 0;
    let dockDragStartTop = 0;

    function onDockDragStart(e) {
      if (e.button !== 0) return;
      isDraggingDock = true;
      dockDragStartY = e.clientY;
      dockDragStartTop = dock.getBoundingClientRect().top;
      dock.classList.add('dragging');

      window.addEventListener('mousemove', onDockDragMove, { passive: false });
      window.addEventListener('mouseup', onDockDragEnd);
      e.preventDefault();
      e.stopPropagation();
    }

    function onDockDragMove(e) {
      if (!isDraggingDock) return;
      const deltaY = e.clientY - dockDragStartY;
      clampAndApplyDockTop(dockDragStartTop + deltaY);
      e.preventDefault();
    }

    function onDockDragEnd() {
      if (!isDraggingDock) return;
      isDraggingDock = false;
      dock.classList.remove('dragging');
      window.removeEventListener('mousemove', onDockDragMove);
      window.removeEventListener('mouseup', onDockDragEnd);

      try {
        sessionStorage.setItem('app_tower_dock_top', String(dockTop));
      } catch (e) {}
      chrome.storage.local.set({ dock_top: dockTop });
    }

    if (dragHandle) dragHandle.addEventListener('mousedown', onDockDragStart);
    if (dragEdge) dragEdge.addEventListener('mousedown', onDockDragStart);

    const handleWindowResize = () => {
      clampAndApplyDockTop(dockTop);
    };
    window.addEventListener('resize', handleWindowResize);

    // Context Menu Element
    const contextMenu = document.createElement('div');
    contextMenu.className = 'dock-context-menu';
    contextMenu.id = 'dock-context-menu';
    contextMenu.innerHTML = `
      <div class="context-menu-header">
        <span class="context-menu-title" id="menu-app-title">App</span>
        <span class="context-menu-badge" id="menu-app-mode-badge">Desktop</span>
      </div>
      <button class="context-menu-item" id="menu-btn-edit-app">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
        </svg>
        Edit App
      </button>
      <button class="context-menu-item" id="menu-btn-reset-bounds">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
          <path d="M3 3v5h5"></path>
        </svg>
        Reset Size & Location
      </button>
      <button class="context-menu-item danger" id="menu-btn-remove-app">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
        Remove App
      </button>
      <div class="dock-divider" style="margin: 4px 0; width: 100%;"></div>
      <button class="context-menu-item danger" id="menu-btn-exclude-site" style="display: none;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line>
        </svg>
        <span id="menu-exclude-site-label">Hide on this site</span>
      </button>
      <button class="context-menu-item" id="menu-btn-open-settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="3"></circle>
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
        </svg>
        Sidebar Settings
      </button>
    `;

    // Toast Element
    const menuToast = document.createElement('div');
    menuToast.className = 'dock-toast';
    menuToast.id = 'dock-toast';

    // Movable Modal Backdrop (Transparent, Zero Page Blur)
    const modalBackdrop = document.createElement('div');
    modalBackdrop.className = 'app-modal-backdrop';
    modalBackdrop.id = 'app-modal-backdrop';

    // Movable Modal Dialog Card (Floating beside sidebar dock)
    const modalCard = document.createElement('div');
    modalCard.className = 'app-modal-card';
    modalCard.id = 'app-modal-card';
    modalCard.innerHTML = `
      <div class="modal-drag-header" id="modal-drag-header" title="Drag to reposition">
        <div class="modal-title-group">
          <span class="modal-drag-handle">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="9" cy="6" r="1.5"></circle>
              <circle cx="15" cy="6" r="1.5"></circle>
              <circle cx="9" cy="12" r="1.5"></circle>
              <circle cx="15" cy="12" r="1.5"></circle>
              <circle cx="9" cy="18" r="1.5"></circle>
              <circle cx="15" cy="18" r="1.5"></circle>
            </svg>
          </span>
          <h3 class="modal-title" id="modal-title-text">Add App to Sidebar</h3>
        </div>
        <button class="modal-close-btn" id="modal-btn-close" title="Close">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="modal-form">
        <div class="input-group">
          <label class="input-label" for="input-app-name">App Name</label>
          <input class="text-input" type="text" id="input-app-name" placeholder="e.g. YouTube, Spotify, Keep" />
        </div>

        <div class="input-group">
          <label class="input-label" for="input-app-url">Destination URL</label>
          <input class="text-input" type="url" id="input-app-url" placeholder="https://example.com" />
        </div>

        <!-- View Mode Slider: Mobile vs Desktop (Sends User-Agent) -->
        <div class="view-mode-container">
          <div class="view-mode-header">
            <span class="view-mode-label">Browser View Mode</span>
            <span class="view-mode-badge" id="view-mode-badge-label">Desktop Layout (User-Agent)</span>
          </div>

          <div class="slider-switch-track">
            <button type="button" class="slider-switch-btn active" id="btn-mode-desktop">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
                <line x1="8" y1="21" x2="16" y2="21"></line>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
              Desktop
            </button>
            <button type="button" class="slider-switch-btn" id="btn-mode-mobile">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
                <line x1="12" y1="18" x2="12" y2="18"></line>
              </svg>
              Mobile
            </button>
          </div>

          <p class="view-mode-desc" id="view-mode-desc-text">
            Sends standard Desktop User-Agent. The website serves its standard desktop client and layout.
          </p>

          <!-- Red Warning Text Underneath the Slider -->
          <div class="view-mode-warning" id="view-mode-warning">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f87171" stroke-width="2">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
              <line x1="12" y1="9" x2="12" y2="13"></line>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
            <span>Changing this setting will reload open windows so the website switches between its Desktop and Mobile layouts.</span>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="modal-btn-cancel">Cancel</button>
          <button type="button" class="btn-primary" id="modal-btn-save">Save App</button>
        </div>
      </div>
    `;

    shadow.appendChild(dock);
    shadow.appendChild(contextMenu);
    shadow.appendChild(menuToast);
    shadow.appendChild(modalBackdrop);
    shadow.appendChild(modalCard);

    // Sidebar & Tab Settings Modal Dialog Card
    const settingsCard = document.createElement('div');
    settingsCard.className = 'settings-modal-card';
    settingsCard.id = 'settings-modal-card';
    settingsCard.innerHTML = `
      <div class="modal-drag-header" id="settings-drag-header">
        <div class="modal-title-group">
          <span class="modal-drag-handle">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0-.33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </span>
          <h3 class="modal-title">Sidebar & Tab Settings</h3>
        </div>
        <button class="modal-close-btn" id="settings-btn-close" title="Close">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="settings-section-block">
        <div class="settings-row">
          <span class="settings-label">Sidebar Width</span>
          <span class="view-mode-badge" id="settings-badge-width">44px</span>
        </div>
        <input type="range" id="settings-input-width" min="36" max="72" value="44" style="width: 100%; accent-color: #3b82f6; margin-top: 4px; cursor: pointer;">
      </div>

      <div class="settings-section-block">
        <span class="settings-label">Sidebar Color</span>
        <div class="settings-color-swatches" id="settings-color-swatches">
          <button type="button" class="settings-swatch active" data-color="#12141a" style="background: #12141a;" title="Obsidian"></button>
          <button type="button" class="settings-swatch" data-color="#0f172a" style="background: #0f172a;" title="Navy"></button>
          <button type="button" class="settings-swatch" data-color="#18181b" style="background: #18181b;" title="Charcoal"></button>
          <button type="button" class="settings-swatch" data-color="#000000" style="background: #000000;" title="True Black"></button>
          <button type="button" class="settings-swatch" data-color="#1e293b" style="background: #1e293b;" title="Slate Gray"></button>
          <button type="button" class="settings-swatch" data-color="#151226" style="background: #151226;" title="Deep Indigo"></button>
          <input type="color" id="settings-input-custom-color" value="#12141a" style="width: 24px; height: 24px; padding: 0; border: none; border-radius: 6px; cursor: pointer; background: none;" title="Custom Color">
        </div>
      </div>

      <!-- Excluded Domains & Pages -->
      <div class="settings-section-block">
        <div class="settings-row">
          <span class="settings-label">Excluded Domains &amp; Pages</span>
          <span class="view-mode-badge" id="settings-exclude-count">0 rules</span>
        </div>
        <span class="settings-subtext">Hide the App Tower rail and edge tab on specific sites or pages.</span>
        <div class="settings-btn-row" id="settings-quick-exclude-row" style="display: none;">
          <button type="button" class="settings-btn-compact danger" id="settings-btn-exclude-domain">Exclude Domain</button>
          <button type="button" class="settings-btn-compact danger" id="settings-btn-exclude-page">Exclude This Page</button>
        </div>
        <div class="settings-input-row">
          <input type="text" id="settings-input-exclude" class="settings-text-input" placeholder="e.g. github.com or site.com/docs/*" autocomplete="off" spellcheck="false">
          <button type="button" id="settings-btn-add-exclude" class="settings-btn-compact accent">Add</button>
        </div>
        <div class="exclusion-list" id="settings-exclusion-list"></div>
      </div>

      <!-- Export & Import Apps Backup -->
      <div class="settings-section-block">
        <div class="settings-row">
          <span class="settings-label">Backup &amp; Transfer Apps</span>
          <span class="view-mode-badge" id="settings-apps-count">0 apps</span>
        </div>
        <span class="settings-subtext">Export your apps list and exclusions to reinstall or move to another computer.</span>
        <div class="settings-btn-row">
          <button type="button" class="settings-btn-compact accent" id="settings-btn-export-file">Export (.json)</button>
          <button type="button" class="settings-btn-compact" id="settings-btn-copy-json">Copy JSON</button>
          <button type="button" class="settings-btn-compact" id="settings-btn-import-file">Import File</button>
          <button type="button" class="settings-btn-compact" id="settings-btn-toggle-paste">Paste JSON</button>
        </div>
        <input type="file" id="settings-input-import-file" accept=".json,application/json" style="display: none;">
        <label class="backup-checkbox-row">
          <input type="checkbox" id="settings-check-replace-apps">
          <span>Replace existing apps when importing</span>
        </label>
        <div class="backup-paste-box" id="settings-paste-box">
          <textarea id="settings-paste-textarea" class="backup-textarea" placeholder="Paste exported App Tower JSON here..."></textarea>
          <div class="settings-btn-row">
            <button type="button" class="settings-btn-compact accent" id="settings-btn-import-paste">Import Pasted JSON</button>
          </div>
        </div>
        <div class="backup-status" id="settings-backup-status"></div>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn-primary" id="settings-btn-done" style="width: 100%;">Done</button>
      </div>
    `;

    shadow.appendChild(settingsCard);

    // Settings Modal Elements
    const settingsBtnClose = settingsCard.querySelector('#settings-btn-close');
    const settingsBtnDone = settingsCard.querySelector('#settings-btn-done');
    const settingsInputWidth = settingsCard.querySelector('#settings-input-width');
    const settingsBadgeWidth = settingsCard.querySelector('#settings-badge-width');
    const settingsSwatches = settingsCard.querySelectorAll('.settings-swatch');
    const settingsCustomColor = settingsCard.querySelector('#settings-input-custom-color');
    const menuBtnOpenSettings = contextMenu.querySelector('#menu-btn-open-settings');
    const menuBtnExcludeSite = contextMenu.querySelector('#menu-btn-exclude-site');
    const menuExcludeSiteLabel = contextMenu.querySelector('#menu-exclude-site-label');

    // Exclusion & Backup Elements
    const settingsQuickExcludeRow = settingsCard.querySelector('#settings-quick-exclude-row');
    const settingsBtnExcludeDomain = settingsCard.querySelector('#settings-btn-exclude-domain');
    const settingsBtnExcludePage = settingsCard.querySelector('#settings-btn-exclude-page');
    const settingsInputExclude = settingsCard.querySelector('#settings-input-exclude');
    const settingsBtnAddExclude = settingsCard.querySelector('#settings-btn-add-exclude');
    const settingsExclusionList = settingsCard.querySelector('#settings-exclusion-list');
    const settingsExcludeCount = settingsCard.querySelector('#settings-exclude-count');

    const settingsAppsCount = settingsCard.querySelector('#settings-apps-count');
    const settingsBtnExportFile = settingsCard.querySelector('#settings-btn-export-file');
    const settingsBtnCopyJson = settingsCard.querySelector('#settings-btn-copy-json');
    const settingsBtnImportFile = settingsCard.querySelector('#settings-btn-import-file');
    const settingsInputImportFile = settingsCard.querySelector('#settings-input-import-file');
    const settingsBtnTogglePaste = settingsCard.querySelector('#settings-btn-toggle-paste');
    const settingsPasteBox = settingsCard.querySelector('#settings-paste-box');
    const settingsPasteTextarea = settingsCard.querySelector('#settings-paste-textarea');
    const settingsBtnImportPaste = settingsCard.querySelector('#settings-btn-import-paste');
    const settingsCheckReplaceApps = settingsCard.querySelector('#settings-check-replace-apps');
    const settingsBackupStatus = settingsCard.querySelector('#settings-backup-status');

    function setBackupStatus(text, isError) {
      if (!settingsBackupStatus) return;
      settingsBackupStatus.textContent = text || '';
      settingsBackupStatus.className = isError ? 'backup-status error' : 'backup-status';
    }

    function updateAppsCountBadge() {
      if (settingsAppsCount) {
        settingsAppsCount.textContent = `${currentApps.length} ${currentApps.length === 1 ? 'app' : 'apps'}`;
      }
    }

    function renderExclusionsList() {
      if (!settingsExclusionList) return;
      if (settingsExcludeCount) {
        settingsExcludeCount.textContent = `${excludedSites.length} ${excludedSites.length === 1 ? 'rule' : 'rules'}`;
      }
      if (settingsQuickExcludeRow) {
        if (isHttpPage()) {
          settingsQuickExcludeRow.style.display = 'flex';
          const domainRule = getCurrentDomainRule();
          if (settingsBtnExcludeDomain) {
            settingsBtnExcludeDomain.textContent = `Hide on ${domainRule}`;
          }
        } else {
          settingsQuickExcludeRow.style.display = 'none';
        }
      }

      settingsExclusionList.innerHTML = '';
      if (!excludedSites.length) {
        const empty = document.createElement('div');
        empty.className = 'exclusion-empty';
        empty.textContent = 'No excluded pages or domains.';
        settingsExclusionList.appendChild(empty);
        return;
      }

      excludedSites.forEach((rule) => {
        const item = document.createElement('div');
        item.className = 'exclusion-item';

        const tag = document.createElement('span');
        tag.className = 'exclusion-tag';
        tag.textContent = rule.includes('/') ? 'Page' : 'Domain';

        const pattern = document.createElement('span');
        pattern.className = 'exclusion-pattern';
        pattern.textContent = rule;
        pattern.title = rule;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'exclusion-remove-btn';
        removeBtn.innerHTML = '&times;';
        removeBtn.title = `Remove ${rule}`;
        removeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const next = excludedSites.filter((r) => r !== rule);
          excludedSites = next;
          chrome.storage.local.set({ excluded_sites: next }, () => {
            renderExclusionsList();
            showToast(`Removed ${rule}`);
          });
        });

        item.appendChild(tag);
        item.appendChild(pattern);
        item.appendChild(removeBtn);
        settingsExclusionList.appendChild(item);
      });
    }

    function addExclusionRule(rawRule, isExplicitPage) {
      const normalized = isExplicitPage ? rawRule : normalizeExclusionRule(rawRule);
      if (!normalized) return;
      if (excludedSites.includes(normalized)) {
        showToast('Already excluded');
        return;
      }
      const next = [...excludedSites, normalized];
      excludedSites = next;
      chrome.storage.local.set({ excluded_sites: next }, () => {
        renderExclusionsList();
        syncDockPresence();
      });
    }

    function buildBackupPayload() {
      const extVersion = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
        ? chrome.runtime.getManifest().version
        : '1.24.0';
      return {
        appTowerBackup: true,
        version: extVersion,
        exportedAt: new Date().toISOString(),
        apps: currentApps.map((app) => ({
          id: app.id,
          name: app.name,
          url: app.url,
          isMobile: !!app.isMobile,
          favicon: app.favicon || cachedFavicons[app.id] || ''
        })),
        excludedSites: [...excludedSites],
        settings: {
          dock_width: currentDockWidth,
          dock_color: currentDockColor,
          dock_top: dockTop
        }
      };
    }

    function downloadJsonFile(jsonStr) {
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename = `app-tower-apps-${dateStr}.json`;
      try {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        (document.body || document.documentElement).appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setBackupStatus(`Exported ${currentApps.length} apps to ${filename}`, false);
        showToast('Backup exported');
      } catch (e) {
        setBackupStatus('Failed to download backup file', true);
      }
    }

    function importAppsFromJson(rawJson, replaceExisting) {
      let parsed;
      try {
        parsed = JSON.parse(rawJson);
      } catch (e) {
        setBackupStatus('Invalid JSON format', true);
        return;
      }

      const incomingList = Array.isArray(parsed)
        ? parsed
        : (parsed && Array.isArray(parsed.apps) ? parsed.apps : null);

      if (!incomingList) {
        setBackupStatus('No apps array found in backup JSON', true);
        return;
      }

      const sanitized = [];
      for (let i = 0; i < incomingList.length; i++) {
        const item = incomingList[i];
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

      let nextApps = replaceExisting ? [] : [...currentApps];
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
          } else {
            cachedFavicons[finalId] = finalApp.favicon;
          }
        }
      });

      const storagePayload = { dock_apps: nextApps };
      if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.excludedSites)) {
        const mergedExclusions = Array.from(
          new Set([
            ...(replaceExisting ? [] : excludedSites),
            ...parsed.excludedSites.map((r) => normalizeExclusionRule(r)).filter(Boolean)
          ])
        );
        excludedSites = mergedExclusions;
        storagePayload.excluded_sites = mergedExclusions;
      }

      currentApps = nextApps;
      chrome.storage.local.set(storagePayload, () => {
        renderAppButtons();
        updateAppsCountBadge();
        renderExclusionsList();
        if (needFavicon.length > 0) {
          chrome.runtime.sendMessage({ action: 'fetch_favicons_batch', apps: needFavicon });
        }
        setBackupStatus(
          replaceExisting
            ? `Restored ${nextApps.length} apps`
            : `Imported ${addedCount} new ${addedCount === 1 ? 'app' : 'apps'} (${sanitized.length - addedCount} skipped)`,
          false
        );
        showToast(replaceExisting ? `Restored ${nextApps.length} apps` : `Imported ${addedCount} apps`);
      });
    }

    function openSettingsModal() {
      closeContextMenu();
      closeAppModal();
      settingsInputWidth.value = String(currentDockWidth);
      settingsBadgeWidth.textContent = `${currentDockWidth}px`;

      settingsSwatches.forEach(s => {
        if (s.getAttribute('data-color') === currentDockColor) {
          s.classList.add('active');
        } else {
          s.classList.remove('active');
        }
      });
      if (settingsCustomColor) settingsCustomColor.value = currentDockColor;
      updateAppsCountBadge();
      renderExclusionsList();
      setBackupStatus('', false);

      modalBackdrop.classList.add('open');
      settingsCard.classList.add('open');
    }

    function closeSettingsModal() {
      modalBackdrop.classList.remove('open');
      settingsCard.classList.remove('open');
    }

    btnDockSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      openSettingsModal();
    });

    if (menuBtnOpenSettings) {
      menuBtnOpenSettings.addEventListener('click', (e) => {
        e.stopPropagation();
        openSettingsModal();
      });
    }

    if (menuBtnExcludeSite) {
      menuBtnExcludeSite.addEventListener('click', (e) => {
        e.stopPropagation();
        closeContextMenu();
        const domain = getCurrentDomainRule();
        if (domain) {
          addExclusionRule(domain, false);
        }
      });
    }

    if (settingsBtnExcludeDomain) {
      settingsBtnExcludeDomain.addEventListener('click', (e) => {
        e.stopPropagation();
        const domain = getCurrentDomainRule();
        if (domain) addExclusionRule(domain, false);
      });
    }

    if (settingsBtnExcludePage) {
      settingsBtnExcludePage.addEventListener('click', (e) => {
        e.stopPropagation();
        const pageRule = getCurrentPageRule();
        if (pageRule) addExclusionRule(pageRule, true);
      });
    }

    if (settingsBtnAddExclude && settingsInputExclude) {
      const submitExclude = () => {
        const val = settingsInputExclude.value.trim();
        if (!val) return;
        addExclusionRule(val, false);
        settingsInputExclude.value = '';
      };
      settingsBtnAddExclude.addEventListener('click', (e) => {
        e.stopPropagation();
        submitExclude();
      });
      settingsInputExclude.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitExclude();
        }
      });
    }

    if (settingsBtnExportFile) {
      settingsBtnExportFile.addEventListener('click', (e) => {
        e.stopPropagation();
        const jsonStr = JSON.stringify(buildBackupPayload(), null, 2);
        downloadJsonFile(jsonStr);
      });
    }

    if (settingsBtnCopyJson) {
      settingsBtnCopyJson.addEventListener('click', async (e) => {
        e.stopPropagation();
        const jsonStr = JSON.stringify(buildBackupPayload(), null, 2);
        try {
          await navigator.clipboard.writeText(jsonStr);
          setBackupStatus(`Copied backup JSON (${currentApps.length} apps) to clipboard`, false);
          showToast('Copied JSON');
        } catch (err) {
          if (settingsPasteBox && settingsPasteTextarea) {
            settingsPasteBox.classList.add('open');
            settingsPasteTextarea.value = jsonStr;
            settingsPasteTextarea.select();
            setBackupStatus('Select and copy JSON above', false);
          }
        }
      });
    }

    if (settingsBtnImportFile && settingsInputImportFile) {
      settingsBtnImportFile.addEventListener('click', (e) => {
        e.stopPropagation();
        settingsInputImportFile.value = '';
        settingsInputImportFile.click();
      });
      settingsInputImportFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const text = typeof reader.result === 'string' ? reader.result : '';
          importAppsFromJson(text, !!(settingsCheckReplaceApps && settingsCheckReplaceApps.checked));
        };
        reader.readAsText(file);
      });
    }

    if (settingsBtnTogglePaste && settingsPasteBox) {
      settingsBtnTogglePaste.addEventListener('click', (e) => {
        e.stopPropagation();
        settingsPasteBox.classList.toggle('open');
        if (settingsPasteBox.classList.contains('open') && settingsPasteTextarea) {
          settingsPasteTextarea.focus();
        }
      });
    }

    if (settingsBtnImportPaste && settingsPasteTextarea) {
      settingsBtnImportPaste.addEventListener('click', (e) => {
        e.stopPropagation();
        const text = settingsPasteTextarea.value.trim();
        if (!text) {
          setBackupStatus('Paste backup JSON before importing', true);
          return;
        }
        importAppsFromJson(text, !!(settingsCheckReplaceApps && settingsCheckReplaceApps.checked));
      });
    }

    settingsBtnClose.addEventListener('click', closeSettingsModal);
    settingsBtnDone.addEventListener('click', closeSettingsModal);

    settingsInputWidth.addEventListener('input', () => {
      const val = parseInt(settingsInputWidth.value, 10);
      currentDockWidth = val;
      settingsBadgeWidth.textContent = `${val}px`;
      updateDockStyles();
      chrome.storage.local.set({ dock_width: val });
    });

    settingsSwatches.forEach(swatch => {
      swatch.addEventListener('click', () => {
        const color = swatch.getAttribute('data-color');
        if (color) {
          currentDockColor = color;
          updateDockStyles();
          chrome.storage.local.set({ dock_color: color });
          settingsSwatches.forEach(s => s.classList.toggle('active', s === swatch));
        }
      });
    });

    if (settingsCustomColor) {
      settingsCustomColor.addEventListener('input', () => {
        currentDockColor = settingsCustomColor.value;
        updateDockStyles();
        chrome.storage.local.set({ dock_color: currentDockColor });
      });
    }

    // Toast feedback helper (Strictly says "Updated" or "Added")
    let toastTimer = null;
    function showToast(text, yPos) {
      if (toastTimer) clearTimeout(toastTimer);
      menuToast.textContent = text;
      if (typeof yPos === 'number') {
        menuToast.style.top = `${Math.max(20, Math.min(window.innerHeight - 60, yPos))}px`;
      }
      menuToast.classList.add('show');
      toastTimer = setTimeout(() => {
        menuToast.classList.remove('show');
      }, 2200);
    }

    // 6. Icon Rendering Helper (Clean authentic Favicon with crisp fallbacks)
    function getAppIconSvg(app) {
      // Check for authentic favicon saved from loaded page or background worker
      const faviconSrc = app.favicon || cachedFavicons[app.id];
      if (faviconSrc) {
        return `<img src="${faviconSrc}" alt="${app.name}" style="width: 20px; height: 20px; border-radius: 4px; object-fit: contain; display: block;" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" /><svg style="display:none;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`;
      }

      if (app.id === 'keep') {
        return `
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M9 21h6v-1.5H9V21zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6C7.8 12.16 7 10.63 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z" fill="#FBBF24"/>
          </svg>
        `;
      }
      if (app.id === 'messages') {
        return `
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z" fill="#3B82F6"/>
            <circle cx="8" cy="10" r="1.5" fill="#3B82F6"/>
            <circle cx="12" cy="10" r="1.5" fill="#3B82F6"/>
            <circle cx="16" cy="10" r="1.5" fill="#3B82F6"/>
          </svg>
        `;
      }

      try {
        const urlObj = new URL(app.url);
        let chromeFaviconUrl = '';
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
          try {
            chromeFaviconUrl = chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(app.url)}&size=32`);
          } catch (e) {}
        }
        const fallbackUrl = chromeFaviconUrl || `https://www.google.com/s2/favicons?domain=${urlObj.hostname}&sz=32`;
        return `<img src="${fallbackUrl}" alt="${app.name}" style="width: 20px; height: 20px; border-radius: 4px; object-fit: contain; display: block;" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" /><svg style="display:none;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`;
      } catch (e) {
        return `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          </svg>
        `;
      }
    }

    // 7. Render Dynamic App Buttons (Vertical Stack with Drag-and-Drop Reordering)
    let draggedAppId = null;
    let targetHoverAppId = null;

    // Shared placeholder dotted square element
    const dropPlaceholder = document.createElement('div');
    dropPlaceholder.className = 'dock-drop-placeholder';
    dropPlaceholder.title = 'Drop here';

    dropPlaceholder.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });

    dropPlaceholder.addEventListener('drop', (e) => {
      e.preventDefault();
      const sourceId = e.dataTransfer.getData('text/plain') || draggedAppId;
      if (sourceId && targetHoverAppId && sourceId !== targetHoverAppId) {
        executeReorder(sourceId, targetHoverAppId);
      }
      cleanupDragState();
    });

    function cleanupDragState() {
      if (dropPlaceholder.parentNode) {
        dropPlaceholder.remove();
      }
      shadow.querySelectorAll('.dock-btn').forEach(b => {
        b.classList.remove('dragging');
        b.classList.remove('drag-over');
      });
      draggedAppId = null;
      targetHoverAppId = null;
    }

    function executeReorder(sourceId, targetAppId) {
      if (!sourceId || !targetAppId || sourceId === targetAppId) return;
      const fromIndex = currentApps.findIndex(a => a.id === sourceId);
      const toIndex = currentApps.findIndex(a => a.id === targetAppId);
      if (fromIndex !== -1 && toIndex !== -1) {
        const [moved] = currentApps.splice(fromIndex, 1);
        currentApps.splice(toIndex, 0, moved);
        chrome.storage.local.set({ dock_apps: currentApps }, () => {
          renderAppButtons();
          showToast('Reordered');
        });
      }
    }

    // Clear placeholder when drag leaves the dock list container
    appListContainer.addEventListener('dragleave', (e) => {
      const related = e.relatedTarget;
      if (!related || !appListContainer.contains(related)) {
        if (dropPlaceholder.parentNode) {
          dropPlaceholder.remove();
        }
      }
    });

    function renderAppButtons() {
      appListContainer.innerHTML = '';
      currentApps.forEach((app, index) => {
        const btn = document.createElement('button');
        btn.className = 'dock-btn';
        btn.id = `btn-app-${app.id}`;
        btn.setAttribute('data-app', app.id);
        btn.setAttribute('draggable', 'true');
        const modeText = app.isMobile ? 'Mobile' : 'Desktop';
        btn.setAttribute('data-tooltip', `${app.name} (${modeText} • Drag to re-order)`);
        btn.innerHTML = getAppIconSvg(app);

        // Drag and drop events for re-arranging icons
        btn.addEventListener('dragstart', (e) => {
          draggedAppId = app.id;
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', app.id);
          btn.classList.add('dragging');
          closeContextMenu();
        });

        btn.addEventListener('dragend', () => {
          cleanupDragState();
        });

        btn.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (draggedAppId && draggedAppId !== app.id) {
            targetHoverAppId = app.id;
            const fromIndex = currentApps.findIndex(a => a.id === draggedAppId);
            const toIndex = currentApps.findIndex(a => a.id === app.id);
            if (fromIndex !== -1 && toIndex !== -1) {
              if (fromIndex < toIndex) {
                // Dragging downwards: display placeholder dotted square right after this button
                if (btn.nextSibling !== dropPlaceholder) {
                  btn.after(dropPlaceholder);
                }
              } else {
                // Dragging upwards: display placeholder dotted square right before this button
                if (btn.previousSibling !== dropPlaceholder) {
                  btn.before(dropPlaceholder);
                }
              }
            }
          }
        });

        btn.addEventListener('drop', (e) => {
          e.preventDefault();
          const sourceId = e.dataTransfer.getData('text/plain') || draggedAppId;
          if (sourceId && sourceId !== app.id) {
            executeReorder(sourceId, app.id);
          }
          cleanupDragState();
        });

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          launchCompanionWindow(app);
        });

        btn.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openContextMenu(app, e);
        });

        appListContainer.appendChild(btn);
      });
      // Dynamic height adjustment: visible sidebar grows/shrinks with app icons
      requestAnimationFrame(() => {
        clampAndApplyDockTop();
      });
    }

    // 8. Launch Floating Companion Window Positioned Adjacent to Dock
    function launchCompanionWindow(app) {
      closeContextMenu();
      const screenWidth = window.screen.availWidth || 1920;
      const screenHeight = window.screen.availHeight || 1080;

      chrome.runtime.sendMessage({
        action: 'toggle_companion_window',
        app: app.id,
        url: app.url,
        isMobile: !!app.isMobile,
        metrics: {
          screenWidth: screenWidth,
          height: screenHeight,
          top: dockTop
        }
      });
    }

    // 9. Context Menu Management
    let activeMenuApp = null;
    const menuAppTitle = shadow.getElementById('menu-app-title');
    const menuAppModeBadge = shadow.getElementById('menu-app-mode-badge');
    const menuBtnEditApp = shadow.getElementById('menu-btn-edit-app');
    const menuBtnResetBounds = shadow.getElementById('menu-btn-reset-bounds');
    const menuBtnRemoveApp = shadow.getElementById('menu-btn-remove-app');

    function openContextMenu(app, mouseEvent) {
      activeMenuApp = app;
      menuAppTitle.textContent = app.name;
      menuAppModeBadge.textContent = app.isMobile ? 'Mobile' : 'Desktop';
      menuAppModeBadge.style.color = app.isMobile ? '#a7f3d0' : '#93c5fd';
      menuAppModeBadge.style.background = app.isMobile ? 'rgba(16, 185, 129, 0.2)' : 'rgba(59, 130, 246, 0.2)';

      if (menuBtnExcludeSite) {
        if (isHttpPage()) {
          menuBtnExcludeSite.style.display = 'flex';
          if (menuExcludeSiteLabel) {
            menuExcludeSiteLabel.textContent = `Hide on ${getCurrentDomainRule()}`;
          }
        } else {
          menuBtnExcludeSite.style.display = 'none';
        }
      }

      const targetY = mouseEvent.clientY || 100;
      const menuHeight = 195;
      const safeTop = Math.max(12, Math.min(window.innerHeight - menuHeight - 12, targetY - 20));
      contextMenu.style.top = `${safeTop}px`;
      contextMenu.classList.add('open');
    }

    function closeContextMenu() {
      contextMenu.classList.remove('open');
      activeMenuApp = null;
    }

    menuBtnEditApp.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeMenuApp) return;
      const appToEdit = activeMenuApp;
      const clickY = parseInt(contextMenu.style.top, 10) || 100;
      closeContextMenu();
      openAppModal(appToEdit, clickY);
    });

    menuBtnResetBounds.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeMenuApp) return;
      const appToReset = activeMenuApp;
      const clientY = parseInt(contextMenu.style.top, 10) || 100;

      chrome.runtime.sendMessage({
        action: 'reset_app_bounds',
        app: appToReset.id
      }, () => {
        showToast(`Reset size & location for ${appToReset.name}`, clientY);
      });

      closeContextMenu();
    });

    menuBtnRemoveApp.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeMenuApp) return;
      const appToRemove = activeMenuApp;
      closeContextMenu();

      currentApps = currentApps.filter(a => a.id !== appToRemove.id);
      chrome.storage.local.set({ dock_apps: currentApps }, () => {
        renderAppButtons();
        showToast(`Removed "${appToRemove.name}" from dock`);
      });
    });

    // 10. Floating Movable Modal Management (Shows to the Left of Sidebar)
    let editingAppId = null;
    let modalIsMobile = false;
    let originalAppConfig = null;

    const modalDragHeader = shadow.getElementById('modal-drag-header');
    const modalTitleText = shadow.getElementById('modal-title-text');
    const inputAppName = shadow.getElementById('input-app-name');
    const inputAppUrl = shadow.getElementById('input-app-url');
    const btnModeDesktop = shadow.getElementById('btn-mode-desktop');
    const btnModeMobile = shadow.getElementById('btn-mode-mobile');
    const viewModeBadgeLabel = shadow.getElementById('view-mode-badge-label');
    const viewModeDescText = shadow.getElementById('view-mode-desc-text');
    const modalBtnClose = shadow.getElementById('modal-btn-close');
    const modalBtnCancel = shadow.getElementById('modal-btn-cancel');
    const modalBtnSave = shadow.getElementById('modal-btn-save');

    // Movable / Dragging support for Modal Dialog
    let isDraggingModal = false;
    let modalDragStartX = 0;
    let modalDragStartY = 0;
    let initialModalLeft = 0;
    let initialModalTop = 0;

    modalDragHeader.addEventListener('mousedown', (e) => {
      if (e.target.closest('#modal-btn-close')) return;
      isDraggingModal = true;
      modalDragStartX = e.clientX;
      modalDragStartY = e.clientY;

      const rect = modalCard.getBoundingClientRect();
      initialModalLeft = rect.left;
      initialModalTop = rect.top;

      modalCard.style.right = 'auto';
      modalCard.style.left = `${initialModalLeft}px`;
      modalCard.style.top = `${initialModalTop}px`;
      modalCard.classList.add('dragging');

      window.addEventListener('mousemove', handleModalMouseMove);
      window.addEventListener('mouseup', handleModalMouseUp);
      e.preventDefault();
    });

    function handleModalMouseMove(e) {
      if (!isDraggingModal) return;
      const deltaX = e.clientX - modalDragStartX;
      const deltaY = e.clientY - modalDragStartY;

      const modalWidth = modalCard.offsetWidth || 375;
      const modalHeight = modalCard.offsetHeight || 380;

      const newLeft = Math.max(10, Math.min(window.innerWidth - modalWidth - 10, initialModalLeft + deltaX));
      const newTop = Math.max(10, Math.min(window.innerHeight - modalHeight - 10, initialModalTop + deltaY));

      modalCard.style.left = `${newLeft}px`;
      modalCard.style.top = `${newTop}px`;
    }

    function handleModalMouseUp() {
      if (isDraggingModal) {
        isDraggingModal = false;
        modalCard.classList.remove('dragging');
        window.removeEventListener('mousemove', handleModalMouseMove);
        window.removeEventListener('mouseup', handleModalMouseUp);
      }
    }

    /**
     * Check if genuine changes were made compared to saved settings:
     * - Only active if changes were made and not toggled back
     * - If editing: compares name, url, and isMobile with originalAppConfig
     * - If new app: requires valid destination URL
     */
    function checkModalCanSave() {
      const currentName = inputAppName.value.trim();
      const currentUrl = inputAppUrl.value.trim();
      const isValidUrl = currentUrl.length > 0 && currentUrl !== 'https://' && currentUrl !== 'http://';

      if (!isValidUrl) {
        modalBtnSave.disabled = true;
        modalBtnSave.classList.add('disabled');
        modalBtnSave.title = 'Enter a valid URL to save';
        return false;
      }

      if (editingAppId && originalAppConfig) {
        const isNameChanged = currentName !== originalAppConfig.name;
        const isUrlChanged = currentUrl !== originalAppConfig.url;
        const isModeChanged = Boolean(modalIsMobile) !== Boolean(originalAppConfig.isMobile);
        const hasChanges = isNameChanged || isUrlChanged || isModeChanged;

        modalBtnSave.disabled = !hasChanges;
        if (hasChanges) {
          modalBtnSave.classList.remove('disabled');
          modalBtnSave.removeAttribute('title');
        } else {
          modalBtnSave.classList.add('disabled');
          modalBtnSave.title = 'No changes made';
        }
        return hasChanges;
      } else {
        // Adding new app: active when valid URL entered
        modalBtnSave.disabled = false;
        modalBtnSave.classList.remove('disabled');
        modalBtnSave.removeAttribute('title');
        return true;
      }
    }

    inputAppName.addEventListener('input', checkModalCanSave);
    inputAppUrl.addEventListener('input', checkModalCanSave);

    function updateModalModeUI(isMobile) {
      modalIsMobile = isMobile;
      if (isMobile) {
        btnModeMobile.classList.add('active', 'mobile');
        btnModeDesktop.classList.remove('active');
        viewModeBadgeLabel.textContent = 'Mobile Layout (User-Agent)';
        viewModeBadgeLabel.style.color = '#34d399';
        viewModeBadgeLabel.style.background = 'rgba(16, 185, 129, 0.15)';
        viewModeDescText.textContent = 'Sends Mobile User-Agent and Sec-CH-UA-Mobile: ?1 so the website automatically serves its mobile layout and navigation.';
      } else {
        btnModeDesktop.classList.add('active');
        btnModeMobile.classList.remove('active', 'mobile');
        viewModeBadgeLabel.textContent = 'Desktop Layout (User-Agent)';
        viewModeBadgeLabel.style.color = '#60a5fa';
        viewModeBadgeLabel.style.background = 'rgba(59, 130, 246, 0.15)';
        viewModeDescText.textContent = 'Sends standard Desktop User-Agent. The website serves its standard desktop client and layout.';
      }
      checkModalCanSave();
    }

    btnModeDesktop.addEventListener('click', () => updateModalModeUI(false));
    btnModeMobile.addEventListener('click', () => updateModalModeUI(true));

    function openAppModal(appToEdit = null, clickY = null) {
      // Position to the left of the sidebar
      modalCard.style.left = 'auto';
      modalCard.style.right = '56px';

      const modalHeight = 420;
      const defaultTop = typeof clickY === 'number'
        ? Math.max(20, Math.min(window.innerHeight - modalHeight - 20, clickY - 40))
        : 80;
      modalCard.style.top = `${defaultTop}px`;

      if (appToEdit) {
        editingAppId = appToEdit.id;
        originalAppConfig = {
          name: (appToEdit.name || '').trim(),
          url: (appToEdit.url || '').trim(),
          isMobile: Boolean(appToEdit.isMobile)
        };
        modalTitleText.textContent = `Edit ${appToEdit.name}`;
        modalBtnSave.textContent = 'Save App';
        inputAppName.value = appToEdit.name;
        inputAppUrl.value = appToEdit.url;
        updateModalModeUI(Boolean(appToEdit.isMobile));
      } else {
        editingAppId = null;
        originalAppConfig = null;
        modalTitleText.textContent = 'Add App to Sidebar';
        modalBtnSave.textContent = 'Add App';
        inputAppName.value = '';
        inputAppUrl.value = 'https://';
        updateModalModeUI(false);
      }

      checkModalCanSave();

      modalBackdrop.classList.add('open');
      modalCard.classList.add('open');

      setTimeout(() => {
        if (inputAppName.value) {
          inputAppUrl.focus();
        } else {
          inputAppName.focus();
        }
      }, 60);
    }

    function closeAppModal() {
      modalBackdrop.classList.remove('open');
      modalCard.classList.remove('open');
      editingAppId = null;
      originalAppConfig = null;
    }

    modalBtnClose.addEventListener('click', closeAppModal);
    modalBtnCancel.addEventListener('click', closeAppModal);
    modalBackdrop.addEventListener('click', closeAppModal);

    modalBtnSave.addEventListener('click', () => {
      if (!checkModalCanSave()) return;

      let name = inputAppName.value.trim();
      let url = inputAppUrl.value.trim();

      if (!url) {
        inputAppUrl.focus();
        return;
      }
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
      }

      if (!name) {
        try {
          const u = new URL(url);
          name = u.hostname.replace('www.', '').split('.')[0];
          name = name.charAt(0).toUpperCase() + name.slice(1);
        } catch (e) {
          name = 'Web App';
        }
      }

      const isEditing = !!editingAppId;
      let savedApp = null;

      if (isEditing) {
        const index = currentApps.findIndex(a => a.id === editingAppId);
        if (index !== -1) {
          const urlChanged = currentApps[index].url !== url;
          currentApps[index] = {
            ...currentApps[index],
            name: name,
            url: url,
            isMobile: modalIsMobile,
            favicon: urlChanged ? '' : (currentApps[index].favicon || '')
          };
          if (urlChanged) {
            delete cachedFavicons[editingAppId];
          }
          savedApp = currentApps[index];
        }
      } else {
        const newId = 'app_' + Date.now();
        savedApp = {
          id: newId,
          name: name,
          url: url,
          isMobile: modalIsMobile,
          favicon: ''
        };
        currentApps.push(savedApp);
      }

      // Save configuration and notify background script to refresh open window without changing size/position
      chrome.storage.local.set({ dock_apps: currentApps }, () => {
        renderAppButtons();
        
        if (savedApp) {
          chrome.runtime.sendMessage({
            action: 'app_config_updated',
            appId: savedApp.id,
            app: savedApp
          });
        }

        closeAppModal();

        // Popup text says strictly "Updated" if updating an existing one, or "Added" if adding a new one
        showToast(isEditing ? 'Updated' : 'Added');
      });
    });

    btnAddApp.addEventListener('click', (e) => {
      e.stopPropagation();
      closeContextMenu();
      const btnRect = btnAddApp.getBoundingClientRect();
      openAppModal(null, btnRect.top);
    });

    // 11. Dock Visibility & Toolbar Toggle
    // (isDockVisible state is declared at top of initAppTowerDock scope)

    function setDockCollapsed(collapsed) {
      isDockVisible = !collapsed;
      try {
        sessionStorage.setItem('app_tower_tab_collapsed', collapsed ? 'true' : 'false');
      } catch (e) {}
      if (collapsed) {
        dock.classList.add('collapsed');
        if (edgeTab) edgeTab.classList.remove('hidden');
        closeContextMenu();
        closeAppModal();
        closeSettingsModal();
      } else {
        dock.classList.remove('collapsed');
        if (edgeTab) edgeTab.classList.add('hidden');
      }
    }

    // 12. Message & Lifecycle Handlers (dispatched from outer controller)
    function onMessage(message, sender, sendResponse) {
      if (message.action === 'toggle_dock') {
        const nextCollapsed = typeof message.collapsed === 'boolean' ? message.collapsed : isDockVisible;
        setDockCollapsed(nextCollapsed);
        sendResponse({ visible: isDockVisible });
        return true;
      }

      if (message.action === 'companion_state_changed') {
        activeAppWindows[message.app] = message.isOpen;
        return true;
      }

      if (message.action === 'app_favicon_updated') {
        if (message.appId && message.favicon) {
          cachedFavicons[message.appId] = message.favicon;
          const found = currentApps.find(a => a.id === message.appId);
          if (found) {
            found.favicon = message.favicon;
          }
          renderAppButtons();
        }
        return true;
      }
    }

    // Global dismiss context menu on click outside
    const handleGlobalClick = () => {
      closeContextMenu();
    };
    window.addEventListener('click', handleGlobalClick);

    // 13. Initialize on Load
    chrome.storage.local.get(['dock_apps', 'app_favicons', 'dock_width', 'dock_color', 'new_tab_override_enabled', 'dock_top'], (data) => {
      if (typeof data.dock_width === 'number') {
        currentDockWidth = data.dock_width;
      }
      if (data.dock_color) {
        currentDockColor = data.dock_color;
      }
      if (typeof data.new_tab_override_enabled === 'boolean') {
        newTabOverrideEnabled = data.new_tab_override_enabled;
      }
      if (data.app_favicons && typeof data.app_favicons === 'object') {
        cachedFavicons = data.app_favicons;
      }
      if (typeof data.dock_top === 'number') {
        dockTop = data.dock_top;
      }
      updateDockStyles();
      clampAndApplyDockTop();

      if (data.dock_apps && Array.isArray(data.dock_apps)) {
        currentApps = data.dock_apps;
      }
      renderAppButtons();
      updateAppsCountBadge();
      renderExclusionsList();

      if (isDockVisible) {
        dock.classList.remove('collapsed');
        if (edgeTab) edgeTab.classList.add('hidden');
      } else {
        dock.classList.add('collapsed');
        if (edgeTab) edgeTab.classList.remove('hidden');
      }

      chrome.runtime.sendMessage({ action: 'get_companion_states' }, (states) => {
        if (states && typeof states === 'object') {
          activeAppWindows = states;
        }
      });
    });

    function onStorageChanges(changes) {
      if (changes.dock_apps && Array.isArray(changes.dock_apps.newValue)) {
        currentApps = changes.dock_apps.newValue;
        renderAppButtons();
        updateAppsCountBadge();
      }
      if (changes.app_favicons && changes.app_favicons.newValue) {
        cachedFavicons = changes.app_favicons.newValue;
        renderAppButtons();
      }
      if (changes.dock_width && typeof changes.dock_width.newValue === 'number') {
        currentDockWidth = changes.dock_width.newValue;
        updateDockStyles();
      }
      if (changes.dock_color && typeof changes.dock_color.newValue === 'string') {
        currentDockColor = changes.dock_color.newValue;
        updateDockStyles();
      }
      if (changes.new_tab_override_enabled && typeof changes.new_tab_override_enabled.newValue === 'boolean') {
        newTabOverrideEnabled = changes.new_tab_override_enabled.newValue;
      }
      if (changes.excluded_sites) {
        renderExclusionsList();
      }
    }

    function destroy() {
      if (toastTimer) clearTimeout(toastTimer);
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('mousemove', onTabDragMove);
      window.removeEventListener('mouseup', onTabDragEnd);
      window.removeEventListener('mousemove', onDockDragMove);
      window.removeEventListener('mouseup', onDockDragEnd);
      window.removeEventListener('mousemove', handleModalMouseMove);
      window.removeEventListener('mouseup', handleModalMouseUp);
      if (host && host.parentNode) {
        host.remove();
      }
    }

    return {
      destroy,
      onStorageChanges,
      onMessage
    };
  }

})();
