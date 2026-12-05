import React, { useState, useEffect, useRef } from 'react';
import { ICON_16_B64 } from '../data/appTowerIcon';
import { 
  Pin, 
  ExternalLink, 
  RotateCw, 
  RotateCcw,
  X, 
  Plus, 
  Sun, 
  Moon, 
  Globe, 
  ShieldCheck, 
  Sparkles, 
  Info, 
  Send, 
  Trash2, 
  Lock,
  Move,
  Maximize2,
  Sliders,
  Smartphone,
  Monitor,
  Edit3,
  Wifi,
  Battery,
  Clock,
  Layers,
  PanelRight,
  Phone,
  Video,
  ArrowLeft,
  CheckSquare,
  Mic,
  Camera,
  Image as ImageIcon,
  Menu,
  Search,
  Settings,
  Mail,
  Calendar,
  CloudSun,
  CloudRain,
  Wind,
  Droplets,
  MapPin,
  GripVertical,
  Ban,
  Download,
  Upload,
  Copy
} from 'lucide-react';

interface MockNote {
  id: string;
  title: string;
  content: string;
  color: string;
  pinned: boolean;
  time: string;
}

interface MockMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  isMe: boolean;
}

export interface ConfigApp {
  id: string;
  name: string;
  url: string;
  isMobile: boolean;
  iconType: 'keep' | 'messages' | 'custom';
}

interface WindowBounds {
  right: number;
  top: number;
  width: number;
  height: number;
}

const DEFAULT_APPS: ConfigApp[] = [];

export const LiveSimulator: React.FC = () => {
  const [apps, setApps] = useState<ConfigApp[]>(() => {
    try {
      const saved = localStorage.getItem('app_tower_apps');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return DEFAULT_APPS;
  });
  const [activeAppId, setActiveAppId] = useState<string | null>(null);
  const [isPinned, setIsPinned] = useState(false);
  // Independent tab-specific collapse states (each browser tab manages its own collapse state)
  // Default is COLLAPSED (true) so users only open the dock on tabs where they want it
  const [tabCollapsedStates, setTabCollapsedStates] = useState<Record<string, boolean>>({
    doc: true,
    portal: true,
    dashboard: true,
    outlook: true,
    scheduler: true,
    newtab: true,
  });
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [statusNotification, setStatusNotification] = useState<string | null>(null);
  const [useLiveIframe, setUseLiveIframe] = useState(false);
  const [activeWebsite, setActiveWebsite] = useState<'doc' | 'portal' | 'dashboard' | 'newtab' | 'outlook' | 'scheduler'>('doc');
  const [isMyDayOpen, setIsMyDayOpen] = useState(true);

  const isDockCollapsed = !!tabCollapsedStates[activeWebsite];

  // Per-App saved window geometry (size & location)
  const [savedBounds, setSavedBounds] = useState<Record<string, WindowBounds>>(() => {
    try {
      const saved = localStorage.getItem('app_tower_bounds');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  });

  // Extension Settings State
  const [newTabOverrideEnabled, setNewTabOverrideEnabled] = useState<boolean>(true);
  const [blurBg, setBlurBg] = useState<boolean>(() => {
    try {
      return localStorage.getItem('app_tower_blur_bg') === 'true';
    } catch (e) {
      return false;
    }
  });

  const [dockWidth, setDockWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('app_tower_dock_width');
      return saved ? parseInt(saved, 10) || 44 : 44;
    } catch (e) {
      return 44;
    }
  });

  const [dockColor, setDockColor] = useState<string>(() => {
    try {
      return localStorage.getItem('app_tower_dock_color') || '#12141a';
    } catch (e) {
      return '#12141a';
    }
  });

  // Dock Vertical Position & Drag-to-Slide State
  const [dockTop, setDockTop] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('app_tower_dock_top');
      return saved ? parseInt(saved, 10) || 60 : 60;
    } catch (e) {
      return 60;
    }
  });

  // Excluded Sites & Backup State
  const [excludedSites, setExcludedSites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('app_tower_excluded_sites');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });
  const [excludeInputVal, setExcludeInputVal] = useState('');
  const [replaceAppsOnImport, setReplaceAppsOnImport] = useState(false);
  const [showPasteBackupBox, setShowPasteBackupBox] = useState(false);
  const [pasteBackupText, setPasteBackupText] = useState('');
  const [backupStatusMsg, setBackupStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('app_tower_excluded_sites', JSON.stringify(excludedSites));
    } catch (e) {}
  }, [excludedSites]);

  const SIM_SITE_URLS: Record<'doc' | 'portal' | 'dashboard' | 'outlook' | 'scheduler' | 'newtab', string> = {
    doc: 'https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZj_A',
    portal: 'https://portal.internal.company.net/engineering/specs',
    dashboard: 'https://analytics.workspace.google.com/live/metrics',
    outlook: 'https://outlook.live.com/mail/0/',
    scheduler: 'https://app.pavillio.com/scheduler/calendar',
    newtab: 'chrome://newtab'
  };

  const normalizeExclusionRule = (raw: string): string => {
    if (!raw || typeof raw !== 'string') return '';
    let s = raw.trim().replace(/#.*$/, '');
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        const host = u.hostname.toLowerCase().replace(/^www\./, '');
        const cleanPath = (u.pathname || '/').replace(/\/+$/, '');
        if (!cleanPath && !u.search) return host;
        return (host + (cleanPath || '/') + (u.search || '')).toLowerCase();
      } catch (e) {
        s = s.replace(/^https?:\/\//i, '');
      }
    }
    s = s.toLowerCase().replace(/^(\*\.|www\.)+/, '');
    if (s.includes('/') && !/^[^/]+\/$/.test(s)) {
      s = s.replace(/\/+$/, '');
    }
    return s;
  };

  const doesRuleMatchUrl = (rawRule: string, rawUrl: string): boolean => {
    const rule = normalizeExclusionRule(rawRule);
    if (!rule || !rawUrl) return false;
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
    } catch {
      return false;
    }
  };

  const activeSiteUrl = SIM_SITE_URLS[activeWebsite];
  const isActiveHttpSite = /^https?:\/\//i.test(activeSiteUrl);
  const activeSiteDomain = isActiveHttpSite
    ? (() => { try { return new URL(activeSiteUrl).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } })()
    : '';
  const activeSitePageRule = isActiveHttpSite
    ? (() => {
        try {
          const u = new URL(activeSiteUrl);
          const h = u.hostname.toLowerCase().replace(/^www\./, '');
          const p = (u.pathname || '/').replace(/\/+$/, '') || '/';
          return h + p;
        } catch {
          return '';
        }
      })()
    : '';
  const isActiveSiteExcluded = isActiveHttpSite && excludedSites.some((r) => doesRuleMatchUrl(r, activeSiteUrl));
  const [dockHeight, setDockHeight] = useState<number>(220);
  const [isDraggingDock, setIsDraggingDock] = useState(false);
  const dockDragStartRef = useRef<{ startY: number; initialTop: number }>({ startY: 0, initialTop: 60 });

  // Expanding Tab Drag-to-Move State
  const [isDraggingTab, setIsDraggingTab] = useState(false);
  const tabDragStartRef = useRef<{ startY: number; initialTop: number }>({ startY: 0, initialTop: 60 });
  const hasDraggedTabRef = useRef<boolean>(false);

  const dockRef = useRef<HTMLElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const [searchProvider, setSearchProvider] = useState<'google' | 'duckduckgo' | 'bing' | 'ecosia' | 'brave' | 'custom'>(() => {
    try {
      return (localStorage.getItem('app_tower_search_provider') as any) || 'google';
    } catch (e) {
      return 'google';
    }
  });

  const [customSearchUrl, setCustomSearchUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('app_tower_custom_search_url') || '';
    } catch (e) {
      return '';
    }
  });

  const [bgType, setBgType] = useState<'gradient' | 'bing' | 'mountain' | 'cosmic' | 'custom'>(() => {
    try {
      return (localStorage.getItem('app_tower_bg_type') as any) || 'gradient';
    } catch (e) {
      return 'gradient';
    }
  });

  const [customBgUrl, setCustomBgUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('app_tower_custom_bg_url') || '';
    } catch (e) {
      return '';
    }
  });

  const [showClockApplet, setShowClockApplet] = useState<boolean>(true);
  const [showWeatherApplet, setShowWeatherApplet] = useState<boolean>(true);
  const [clockPos, setClockPos] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = localStorage.getItem('app_tower_sim_clock_pos');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return parsed;
        }
      }
    } catch (e) {}
    return { x: 24, y: 28 };
  });

  const [weatherPos, setWeatherPos] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = localStorage.getItem('app_tower_sim_weather_pos');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return parsed;
        }
      }
    } catch (e) {}
    return { x: 24, y: 175 };
  });

  useEffect(() => {
    try {
      localStorage.setItem('app_tower_sim_clock_pos', JSON.stringify(clockPos));
    } catch (e) {}
  }, [clockPos]);

  useEffect(() => {
    try {
      localStorage.setItem('app_tower_sim_weather_pos', JSON.stringify(weatherPos));
    } catch (e) {}
  }, [weatherPos]);

  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [configModalPos, setConfigModalPos] = useState<{ right: number; top: number }>({ right: 20, top: 48 });
  const [isDraggingConfigModal, setIsDraggingConfigModal] = useState(false);
  const configModalDragStart = useRef<{ startX: number; startY: number; initRight: number; initTop: number }>({
    startX: 0, startY: 0, initRight: 20, initTop: 48
  });
  const [bypassDisabledNotice, setBypassDisabledNotice] = useState(false);

  // Time & Location state
  const [currentTime, setCurrentTime] = useState(new Date());
  const [userLocation, setUserLocation] = useState('San Francisco, CA');
  const [userWeather, setUserWeather] = useState({ temp: 68, condition: 'Partly Cloudy', wind: 8, humidity: 55 });
  const [customZip, setCustomZip] = useState<string>(() => {
    try {
      return localStorage.getItem('app_tower_custom_zip') || '';
    } catch (e) {
      return '';
    }
  });
  const [zipInputVal, setZipInputVal] = useState<string>(() => {
    try {
      return localStorage.getItem('app_tower_custom_zip') || '';
    } catch (e) {
      return '';
    }
  });
  const [zipStatusText, setZipStatusText] = useState<string>('Detecting location automatically...');
  const [zipStatusType, setZipStatusType] = useState<'loading' | 'custom' | 'auto' | 'error'>('auto');
  const [resolvedTimezone, setResolvedTimezone] = useState<string>('');
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  // Draggable state for Clock & Weather applets inside Simulator
  const [draggingApplet, setDraggingApplet] = useState<'clock' | 'weather' | null>(null);
  const [gridSnap, setGridSnap] = useState<boolean>(true);
  const appletDragStart = useRef<{ startX: number; startY: number; initX: number; initY: number }>({
    startX: 0, startY: 0, initX: 0, initY: 0
  });

  const handleStartAppletDrag = (e: React.MouseEvent, type: 'clock' | 'weather') => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingApplet(type);
    const init = type === 'clock' ? clockPos : weatherPos;
    appletDragStart.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: init.x,
      initY: init.y
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingApplet) return;
      const dx = e.clientX - appletDragStart.current.startX;
      const dy = e.clientY - appletDragStart.current.startY;
      const rawX = appletDragStart.current.initX + dx;
      const rawY = appletDragStart.current.initY + dy;

      let targetX = rawX;
      let targetY = rawY;

      if (viewportRef.current) {
        const vpRect = viewportRef.current.getBoundingClientRect();
        const centerX = vpRect.width / 2;
        const centerY = vpRect.height / 2;

        if (gridSnap) {
          targetX = centerX + Math.round((rawX - centerX) / 20) * 20;
          targetY = centerY + Math.round((rawY - centerY) / 20) * 20;
        }

        const maxX = Math.max(12, vpRect.width - 250);
        const maxY = Math.max(12, vpRect.height - 180);
        targetX = Math.max(12, Math.min(maxX, targetX));
        targetY = Math.max(12, Math.min(maxY, targetY));
      }

      if (draggingApplet === 'clock') {
        setClockPos({ x: Math.round(targetX), y: Math.round(targetY) });
      } else {
        setWeatherPos({ x: Math.round(targetX), y: Math.round(targetY) });
      }
    };

    const handleMouseUp = () => {
      if (draggingApplet) setDraggingApplet(null);
    };

    if (draggingApplet) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [draggingApplet, gridSnap]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingConfigModal) return;
      const dx = e.clientX - configModalDragStart.current.startX;
      const dy = e.clientY - configModalDragStart.current.startY;
      const newRight = Math.max(12, Math.min(650, configModalDragStart.current.initRight - dx));
      const newTop = Math.max(12, Math.min(350, configModalDragStart.current.initTop + dy));
      setConfigModalPos({ right: newRight, top: newTop });
    };

    const handleMouseUp = () => {
      if (isDraggingConfigModal) setIsDraggingConfigModal(false);
    };

    if (isDraggingConfigModal) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDraggingConfigModal]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Attempt location & weather fetch based on custom ZIP code or Auto IP
    const fetchLoc = async () => {
      try {
        let lat = 40.7128;
        let lon = -74.0060;
        let city = 'New York';
        let tz = '';
        let isCustom = false;

        const userZip = customZip.trim();

        if (userZip) {
          setZipStatusType('loading');
          setZipStatusText(`Resolving location for "${userZip}"...`);

          let geoSuccess = false;

          // 1. Try US 5-digit ZIP via zippopotam.us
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
            } catch (e) {}
          }

          // 2. Open-Meteo geocoding search fallback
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
            } catch (e) {}
          }

          if (!geoSuccess) {
            setZipStatusType('error');
            setZipStatusText(`ZIP "${userZip}" not found. Falling back to Auto IP...`);
          }
        }

        // Auto IP fallback (only if user has not configured a custom ZIP)
        if (!isCustom && !userZip) {
          let foundAuto = false;
          // 1. Try ipwho.is
          try {
            const ipRes = await fetch('https://ipwho.is/');
            if (ipRes.ok) {
              const ipData = await ipRes.json();
              if (ipData && ipData.success !== false && typeof ipData.latitude === 'number' && typeof ipData.longitude === 'number') {
                lat = ipData.latitude;
                lon = ipData.longitude;
                const region = ipData.region_code || ipData.region || '';
                city = ipData.city ? (region ? `${ipData.city}, ${region}` : ipData.city) : (ipData.country || 'Local');
                if (ipData.timezone && ipData.timezone.id) tz = ipData.timezone.id;
                foundAuto = true;
              }
            }
          } catch (e) {}

          // 2. Try geojs.io
          if (!foundAuto) {
            try {
              const geoRes = await fetch('https://get.geojs.io/v1/ip/geo.json');
              if (geoRes.ok) {
                const geoData = await geoRes.json();
                const gLat = parseFloat(geoData.latitude);
                const gLon = parseFloat(geoData.longitude);
                if (!isNaN(gLat) && !isNaN(gLon)) {
                  lat = gLat;
                  lon = gLon;
                  const region = geoData.region || '';
                  city = geoData.city ? (region ? `${geoData.city}, ${region}` : geoData.city) : (geoData.country || 'Local');
                  if (geoData.timezone) tz = geoData.timezone;
                  foundAuto = true;
                }
              }
            } catch (e) {}
          }

          // 3. Try ipapi.co
          if (!foundAuto) {
            try {
              const ipRes = await fetch('https://ipapi.co/json/');
              if (ipRes.ok) {
                const ipData = await ipRes.json();
                if (ipData && !ipData.error && typeof ipData.latitude === 'number' && typeof ipData.longitude === 'number') {
                  lat = ipData.latitude;
                  lon = ipData.longitude;
                  const region = ipData.region_code || ipData.region || '';
                  city = ipData.city ? (region ? `${ipData.city}, ${region}` : ipData.city) : 'Local';
                  if (ipData.timezone) tz = ipData.timezone;
                  foundAuto = true;
                }
              }
            } catch (e) {}
          }

          // 4. Client-side Intl timezone fallback
          if (!foundAuto) {
            try {
              const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
              if (localTz) {
                city = localTz.split('/').pop()?.replace(/_/g, ' ') || 'Local';
                tz = localTz;
              }
            } catch (e) {}
          }
        }

        setUserLocation(city);

        // Fetch live weather and timezone from open-meteo
        const wRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relativehumidity_2m&temperature_unit=fahrenheit&windspeed_unit=mph&timezone=auto`);
        if (wRes.ok) {
          const wData = await wRes.json();
          const detectedTz = wData.timezone || tz || '';
          if (detectedTz) {
            setResolvedTimezone(detectedTz);
          }

          if (wData.current_weather) {
            const code = wData.current_weather.weathercode;
            let condition = 'Partly Cloudy';
            if (code === 0) condition = 'Clear Sky';
            else if (code >= 51 && code <= 67) condition = 'Rain Showers';
            else if (code >= 71 && code <= 77) condition = 'Snow';
            else if (code >= 80 && code <= 99) condition = 'Thunderstorm';
            else if (code >= 45 && code <= 48) condition = 'Foggy';

            const humidity = (wData.hourly && wData.hourly.relativehumidity_2m && wData.hourly.relativehumidity_2m[0]) || 55;

            setUserWeather({
              temp: Math.round(wData.current_weather.temperature),
              condition,
              wind: Math.round(wData.current_weather.windspeed),
              humidity
            });
          }

          if (isCustom) {
            setZipStatusType('custom');
            const tzLabel = detectedTz ? ` (${detectedTz})` : '';
            setZipStatusText(`Custom ZIP ${userZip}: ${city}${tzLabel}`);
          } else if (!userZip) {
            setZipStatusType('auto');
            const tzLabel = detectedTz ? ` (${detectedTz})` : '';
            setZipStatusText(`Auto IP: ${city}${tzLabel}`);
          }
        }
      } catch (e) {
        setUserLocation('San Francisco, CA');
      }
    };
    fetchLoc();
  }, [customZip]);

  // Persist settings changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('app_tower_dock_width', String(dockWidth));
    } catch (e) {}
  }, [dockWidth]);

  useEffect(() => {
    try {
      localStorage.setItem('app_tower_dock_color', dockColor);
    } catch (e) {}
  }, [dockColor]);

  useEffect(() => {
    try {
      localStorage.setItem('app_tower_override_enabled', String(newTabOverrideEnabled));
    } catch (e) {}
  }, [newTabOverrideEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('app_tower_search_provider', searchProvider);
      localStorage.setItem('app_tower_custom_search_url', customSearchUrl);
      localStorage.setItem('app_tower_bg_type', bgType);
      localStorage.setItem('app_tower_custom_bg_url', customBgUrl);
    } catch (e) {}
  }, [searchProvider, customSearchUrl, bgType, customBgUrl]);

  // Persist apps and window bounds changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('app_tower_bounds', JSON.stringify(savedBounds));
    } catch (e) {}
  }, [savedBounds]);

  useEffect(() => {
    try {
      localStorage.setItem('app_tower_apps', JSON.stringify(apps));
    } catch (e) {}
  }, [apps]);

  // Modal State for Add & Edit App (Shows to the left of the dock, movable, no page blur)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<ConfigApp | null>(null);
  const [modalName, setModalName] = useState('');
  const [modalUrl, setModalUrl] = useState('');
  const [modalIsMobile, setModalIsMobile] = useState(false);
  const [modalPos, setModalPos] = useState<{ left?: number; right?: number; top: number }>({ right: 56, top: 70 });
  const [isDraggingModal, setIsDraggingModal] = useState(false);
  const modalDragRef = useRef<{ startX: number; startY: number; initialLeft: number; initialTop: number }>({
    startX: 0,
    startY: 0,
    initialLeft: 0,
    initialTop: 70
  });

  // Refresh indicator when mode changes while window is open
  const [isWindowRefreshing, setIsWindowRefreshing] = useState(false);

  // Dragging and resizing state for companion window
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<null | 'left' | 'corner'>(null);
  const dragStartRef = useRef<{ startX: number; startY: number; initialRight: number; initialTop: number; initialWidth: number; initialHeight: number }>({
    startX: 0,
    startY: 0,
    initialRight: 44,
    initialTop: 12,
    initialWidth: 460,
    initialHeight: 580
  });

  // Right-click context menu state
  const [contextMenu, setContextMenu] = useState<{
    app: ConfigApp;
    topPos: number;
  } | null>(null);

  // Mock Keep data
  const [notes, setNotes] = useState<MockNote[]>([
    {
      id: '1',
      title: 'Sprint Planning',
      content: '1. User-Agent switching configured via declarativeNetRequest\n2. Mobile view sends Pixel Mobile UA & Sec-CH-UA-Mobile: ?1\n3. Desktop view sends standard desktop UA\n4. Window auto-reloads so website switches its layout',
      color: 'bg-amber-950/60 border-amber-600/40 text-amber-100',
      pinned: true,
      time: '10:42 AM'
    },
    {
      id: '2',
      title: 'Architecture Rules',
      content: '• Universal Floating Rail (Leaves host DOM 100% untouched)\n• Frameless companion windows (zero iframes, zero 403 errors)\n• Independent bounds saved per app\n• Toast says "Updated" on edit, "Added" on new app',
      color: 'bg-emerald-950/60 border-emerald-600/40 text-emerald-100',
      pinned: false,
      time: 'Yesterday'
    }
  ]);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [isCreatingNote, setIsCreatingNote] = useState(false);

  // Mock Messages data
  const [selectedConversation, setSelectedConversation] = useState('alex');
  const [messages, setMessages] = useState<MockMessage[]>([
    { id: '1', sender: 'Alex', text: 'Does toggling the Mobile slider send a Mobile User-Agent to the website?', time: '09:15 AM', isMe: false },
    { id: '2', sender: 'Me', text: 'Yes! The extension sends a mobile User-Agent header so the website serves its actual mobile layout.', time: '09:16 AM', isMe: true },
    { id: '3', sender: 'Alex', text: 'And for desktop mode it sends standard desktop User-Agent?', time: '09:18 AM', isMe: false },
    { id: '4', sender: 'Me', text: 'Exactly. It switches between desktop and mobile layouts on the fly!', time: '09:19 AM', isMe: true }
  ]);
  const [chatInput, setChatInput] = useState('');

  const notificationTimeoutRef = useRef<number | null>(null);

  const showNotification = (msg: string) => {
    if (notificationTimeoutRef.current) {
      window.clearTimeout(notificationTimeoutRef.current);
    }
    setStatusNotification(msg);
    notificationTimeoutRef.current = window.setTimeout(() => {
      setStatusNotification(null);
    }, 2400);
  };

  // Keyboard navigation & dismissal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isModalOpen) {
          setIsModalOpen(false);
          return;
        }
        if (contextMenu) {
          setContextMenu(null);
          return;
        }
        if (activeAppId && !isPinned) {
          setActiveAppId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeAppId, isPinned, contextMenu, isModalOpen]);

  // Monitor dock height dynamically so the expanding tab stays centered at all times
  useEffect(() => {
    const updateH = () => {
      if (dockRef.current && dockRef.current.offsetHeight > 0) {
        setDockHeight(dockRef.current.offsetHeight);
      }
    };
    updateH();
    const t = setTimeout(updateH, 60);
    return () => clearTimeout(t);
  }, [apps, isDockCollapsed]);

  useEffect(() => {
    if (!dockRef.current) return;
    try {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentRect.height > 0) {
            setDockHeight(entry.contentRect.height);
          }
        }
      });
      ro.observe(dockRef.current);
      return () => ro.disconnect();
    } catch (e) {}
  }, []);

  // Global mouse listeners for Dragging Modal, Dragging Window, and Resizing Window
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      // Dock dragging (slide visible sidebar up/down)
      if (isDraggingDock) {
        const deltaY = e.clientY - dockDragStartRef.current.startY;
        const containerHeight = viewportRef.current?.clientHeight || 620;
        const currentDockHeight = dockRef.current?.offsetHeight || dockHeight || 200;
        const minTop = 8;
        const maxTop = Math.max(minTop, containerHeight - currentDockHeight - 8);
        const newTop = Math.max(minTop, Math.min(maxTop, dockDragStartRef.current.initialTop + deltaY));
        setDockTop(newTop);
        try {
          localStorage.setItem('app_tower_dock_top', newTop.toString());
        } catch (err) {}
        return;
      }

      // Expanding tab dragging (slide tab & sidebar up/down while collapsed)
      if (isDraggingTab) {
        const deltaY = e.clientY - tabDragStartRef.current.startY;
        if (Math.abs(deltaY) > 3) {
          hasDraggedTabRef.current = true;
        }
        const containerHeight = viewportRef.current?.clientHeight || 620;
        const currentDockHeight = dockRef.current?.offsetHeight || dockHeight || 200;
        const minTop = 8;
        const maxTop = Math.max(minTop, containerHeight - currentDockHeight - 8);
        const newTop = Math.max(minTop, Math.min(maxTop, tabDragStartRef.current.initialTop + deltaY));
        setDockTop(newTop);
        try {
          localStorage.setItem('app_tower_dock_top', newTop.toString());
        } catch (err) {}
        return;
      }

      // Modal dragging
      if (isDraggingModal) {
        const deltaX = e.clientX - modalDragRef.current.startX;
        const deltaY = e.clientY - modalDragRef.current.startY;
        const newLeft = Math.max(10, Math.min(800, modalDragRef.current.initialLeft + deltaX));
        const newTop = Math.max(10, Math.min(460, modalDragRef.current.initialTop + deltaY));
        setModalPos({ left: newLeft, top: newTop });
        return;
      }

      if (!activeAppId) return;

      if (isDragging) {
        const deltaX = dragStartRef.current.startX - e.clientX;
        const deltaY = e.clientY - dragStartRef.current.startY;

        const minRight = isDockCollapsed ? 12 : dockWidth;
        const newRight = Math.max(minRight, Math.min(800, dragStartRef.current.initialRight + deltaX));
        const newTop = Math.max(0, Math.min(400, dragStartRef.current.initialTop + deltaY));

        setSavedBounds(prev => {
          const base = prev[activeAppId] || getBoundsForApp(activeAppId);
          return {
            ...prev,
            [activeAppId]: {
              ...base,
              right: newRight,
              top: newTop
            }
          };
        });
      } else if (isResizing) {
        if (isResizing === 'left') {
          const deltaX = dragStartRef.current.startX - e.clientX;
          const newWidth = Math.max(340, Math.min(760, dragStartRef.current.initialWidth + deltaX));
          setSavedBounds(prev => {
            const base = prev[activeAppId] || getBoundsForApp(activeAppId);
            return {
              ...prev,
              [activeAppId]: {
                ...base,
                width: newWidth
              }
            };
          });
        } else if (isResizing === 'corner') {
          const deltaX = dragStartRef.current.startX - e.clientX;
          const deltaY = e.clientY - dragStartRef.current.startY;
          const newWidth = Math.max(340, Math.min(760, dragStartRef.current.initialWidth + deltaX));
          const newHeight = Math.max(380, Math.min(800, dragStartRef.current.initialHeight + deltaY));
          setSavedBounds(prev => {
            const base = prev[activeAppId] || getBoundsForApp(activeAppId);
            return {
              ...prev,
              [activeAppId]: {
                ...base,
                width: newWidth,
                height: newHeight
              }
            };
          });
        }
      }
    };

    const handleMouseUp = () => {
      if (isDraggingDock) {
        setIsDraggingDock(false);
      }
      if (isDraggingTab) {
        setIsDraggingTab(false);
      }
      if (isDraggingModal) {
        setIsDraggingModal(false);
      }
      if (isDragging) {
        setIsDragging(false);
      }
      if (isResizing) {
        setIsResizing(null);
      }
    };

    if (isDragging || isResizing || isDraggingModal || isDraggingDock || isDraggingTab) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, isDraggingModal, isDraggingDock, isDraggingTab, dockHeight, activeAppId, apps]);

  const activeApp = apps.find(a => a.id === activeAppId) || null;

  const getDefaultBoundsForApp = (app: ConfigApp): WindowBounds => {
    if (app.isMobile) {
      return { right: 44, top: 12, width: 380, height: 620 };
    }
    return { right: 44, top: 12, width: 480, height: 580 };
  };

  const getBoundsForApp = (appId: string): WindowBounds => {
    const existing = savedBounds[appId];
    if (
      existing &&
      typeof existing.right === 'number' &&
      typeof existing.top === 'number' &&
      typeof existing.width === 'number' &&
      typeof existing.height === 'number'
    ) {
      return existing;
    }
    const app = apps.find(a => a.id === appId);
    return app ? getDefaultBoundsForApp(app) : { right: 44, top: 12, width: 460, height: 580 };
  };

  const currentBounds = activeApp ? getBoundsForApp(activeApp.id) : { right: 44, top: 12, width: 460, height: 580 };

  const handleStartDrag = (e: React.MouseEvent) => {
    if (!activeApp) return;
    const current = getBoundsForApp(activeApp.id);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialRight: current.right,
      initialTop: current.top,
      initialWidth: current.width,
      initialHeight: current.height
    };
    setIsDragging(true);
  };

  const handleStartResize = (e: React.MouseEvent, type: 'left' | 'corner') => {
    e.stopPropagation();
    if (!activeApp) return;
    const current = getBoundsForApp(activeApp.id);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialRight: current.right,
      initialTop: current.top,
      initialWidth: current.width,
      initialHeight: current.height
    };
    setIsResizing(type);
  };

  const handleStartModalDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    const modalEl = document.getElementById('simulator-modal-card');
    if (!modalEl) return;
    const rect = modalEl.getBoundingClientRect();
    const parent = modalEl.parentElement;
    const parentRect = parent ? parent.getBoundingClientRect() : { left: 0, top: 0 };
    const curLeft = rect.left - parentRect.left;
    const curTop = rect.top - parentRect.top;

    modalDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialLeft: curLeft,
      initialTop: curTop
    };
    setIsDraggingModal(true);
  };

  const resetBoundsForApp = (app: ConfigApp) => {
    const defaults = getDefaultBoundsForApp(app);
    setSavedBounds(prev => ({
      ...prev,
      [app.id]: { ...defaults }
    }));
    setContextMenu(null);
    showNotification(`Reset size & location for ${app.name}`);
  };

  const openAddAppModal = () => {
    setEditingApp(null);
    setModalName('');
    setModalUrl('https://');
    setModalIsMobile(false);
    setModalPos({ right: 56, top: 70 });
    setIsModalOpen(true);
  };

  const openEditAppModal = (app: ConfigApp) => {
    setEditingApp(app);
    setModalName(app.name);
    setModalUrl(app.url);
    setModalIsMobile(!!app.isMobile);
    setModalPos({ right: 56, top: 70 });
    setIsModalOpen(true);
  };

  const handleSaveModalApp = (e: React.FormEvent) => {
    e.preventDefault();
    let url = modalUrl.trim();
    if (!url) return;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }

    let name = modalName.trim();
    if (!name) {
      try {
        const u = new URL(url);
        name = u.hostname.replace('www.', '').split('.')[0];
        name = name.charAt(0).toUpperCase() + name.slice(1);
      } catch {
        name = 'Web App';
      }
    }

    if (editingApp) {
      // Update existing app
      setApps(prev => prev.map(a => a.id === editingApp.id ? {
        ...a,
        name,
        url,
        isMobile: modalIsMobile
      } : a));

      // PRESERVE existing window size and location! Do not revert bounds!
      // If the app doesn't have saved bounds yet, only then initialize default bounds.
      setSavedBounds(prev => {
        if (prev[editingApp.id]) {
          return prev; // Keep exact custom size and location!
        }
        return {
          ...prev,
          [editingApp.id]: getDefaultBoundsForApp({ ...editingApp, isMobile: modalIsMobile })
        };
      });

      // If this app is currently open, trigger live window reload so the site switches layouts
      if (activeAppId === editingApp.id) {
        setIsWindowRefreshing(true);
        setTimeout(() => setIsWindowRefreshing(false), 450);
      }

      // Popup text says strictly "Updated"
      showNotification('Updated');
    } else {
      // Add new app
      const newId = 'custom_' + Date.now();
      const newApp: ConfigApp = {
        id: newId,
        name,
        url,
        isMobile: modalIsMobile,
        iconType: 'custom'
      };
      setApps(prev => [...prev, newApp]);
      setSavedBounds(prev => ({
        ...prev,
        [newId]: {
          right: 44,
          top: 12,
          width: modalIsMobile ? 380 : 480,
          height: modalIsMobile ? 620 : 580
        }
      }));
      setActiveAppId(newId);

      // Popup text says strictly "Added"
      showNotification('Added');
    }

    setIsModalOpen(false);
  };

  const handleRemoveApp = (app: ConfigApp) => {
    setContextMenu(null);
    if (apps.length <= 1) {
      showNotification('Cannot delete the last remaining app');
      return;
    }
    setApps(prev => prev.filter(a => a.id !== app.id));
    if (activeAppId === app.id) {
      setActiveAppId(null);
    }
    showNotification(`Removed "${app.name}" from sidebar dock`);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() && !newNoteContent.trim()) return;
    const newNote: MockNote = {
      id: Date.now().toString(),
      title: newNoteTitle.trim() || 'Untitled',
      content: newNoteContent.trim(),
      color: 'bg-blue-950/60 border-blue-600/40 text-blue-100',
      pinned: false,
      time: 'Just now'
    };
    setNotes(prev => [newNote, ...prev]);
    setNewNoteTitle('');
    setNewNoteContent('');
    setIsCreatingNote(false);
    showNotification('Note saved');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const newMsg: MockMessage = {
      id: Date.now().toString(),
      sender: 'Me',
      text: chatInput.trim(),
      time: 'Just now',
      isMe: true
    };
    setMessages(prev => [...prev, newMsg]);
    setChatInput('');

    setTimeout(() => {
      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'Alex',
          text: 'The server detected the mobile User-Agent and switched to mobile layout!',
          time: 'Just now',
          isMe: false
        }
      ]);
    }, 1200);
  };

  const toggleDockFromToolbar = () => {
    if (isActiveSiteExcluded) {
      showNotification(`App Tower is excluded on ${activeSiteDomain} — click Restore in pill`);
      return;
    }
    setTabCollapsedStates(prev => {
      const next = !prev[activeWebsite];
      showNotification(
        next 
          ? `Dock collapsed on ${activeWebsite.toUpperCase()} tab (independent tab state)` 
          : `Dock expanded on ${activeWebsite.toUpperCase()} tab`
      );
      return {
        ...prev,
        [activeWebsite]: next
      };
    });
  };

  const handleAddExclusionRule = (rawRule: string, isExplicitPage = false) => {
    const normalized = isExplicitPage ? rawRule : normalizeExclusionRule(rawRule);
    if (!normalized) return;
    if (excludedSites.includes(normalized)) {
      showNotification(`Already excluded: ${normalized}`);
      return;
    }
    setExcludedSites(prev => [...prev, normalized]);
    setContextMenu(null);
    showNotification(`Excluded ${normalized}`);
  };

  const handleRemoveExclusionRule = (rule: string) => {
    setExcludedSites(prev => prev.filter(r => r !== rule));
    showNotification(`Removed exclusion: ${rule}`);
  };

  const handleRestoreActiveSite = () => {
    setExcludedSites(prev => prev.filter(r => !doesRuleMatchUrl(r, activeSiteUrl)));
    setTabCollapsedStates(prev => ({ ...prev, [activeWebsite]: false }));
    showNotification(`Restored App Tower on ${activeSiteDomain}`);
  };

  const buildBackupJsonString = () => {
    return JSON.stringify(
      {
        appTowerBackup: true,
        version: '1.23',
        exportedAt: new Date().toISOString(),
        apps: apps.map(a => ({
          id: a.id,
          name: a.name,
          url: a.url,
          isMobile: !!a.isMobile,
          iconType: a.iconType
        })),
        excludedSites: [...excludedSites],
        settings: {
          dock_width: dockWidth,
          dock_color: dockColor,
          dock_top: dockTop
        }
      },
      null,
      2
    );
  };

  const handleExportBackupFile = () => {
    const jsonStr = buildBackupJsonString();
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
    setBackupStatusMsg({ text: `Exported ${apps.length} apps to ${filename}` });
    showNotification(`Exported ${apps.length} apps`);
  };

  const handleCopyBackupJson = async () => {
    const jsonStr = buildBackupJsonString();
    try {
      await navigator.clipboard.writeText(jsonStr);
      setBackupStatusMsg({ text: `Copied JSON backup (${apps.length} apps) to clipboard` });
      showNotification('Copied backup JSON');
    } catch {
      setShowPasteBackupBox(true);
      setPasteBackupText(jsonStr);
      setBackupStatusMsg({ text: 'JSON placed in text box below for copying' });
    }
  };

  const handleImportBackupJson = (rawJson: string) => {
    let parsed: any;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      setBackupStatusMsg({ text: 'Invalid JSON format', isError: true });
      return;
    }

    const incoming = Array.isArray(parsed)
      ? parsed
      : (parsed && Array.isArray(parsed.apps) ? parsed.apps : null);

    if (!incoming) {
      setBackupStatusMsg({ text: 'No apps array found in JSON', isError: true });
      return;
    }

    const sanitized: ConfigApp[] = [];
    incoming.forEach((item: any, idx: number) => {
      if (!item || typeof item.url !== 'string' || !item.url.trim()) return;
      let cleanUrl = item.url.trim();
      if (!/^https?:\/\//i.test(cleanUrl)) cleanUrl = 'https://' + cleanUrl;
      let cleanName = typeof item.name === 'string' ? item.name.trim() : '';
      if (!cleanName) {
        try {
          const u = new URL(cleanUrl);
          const part = u.hostname.replace(/^www\./, '').split('.')[0] || 'App';
          cleanName = part.charAt(0).toUpperCase() + part.slice(1);
        } catch {
          cleanName = 'Web App';
        }
      }
      const cleanId = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `app_${Date.now()}_${idx}`;
      const iconType: ConfigApp['iconType'] =
        item.iconType === 'keep' || item.iconType === 'messages' ? item.iconType : 'custom';
      sanitized.push({
        id: cleanId,
        name: cleanName,
        url: cleanUrl,
        isMobile: !!item.isMobile,
        iconType
      });
    });

    const baseList = replaceAppsOnImport ? [] : [...apps];
    let addedCount = 0;
    sanitized.forEach((app, idx) => {
      const key = `${app.url.replace(/\/+$/, '').toLowerCase()}|${app.isMobile ? 'm' : 'd'}`;
      const exists = baseList.some(
        e => `${e.url.replace(/\/+$/, '').toLowerCase()}|${e.isMobile ? 'm' : 'd'}` === key
      );
      if (!exists) {
        let finalId = app.id;
        while (baseList.some(e => e.id === finalId)) {
          finalId = `app_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}`;
        }
        baseList.push({ ...app, id: finalId });
        addedCount++;
      }
    });

    setApps(baseList);
    if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.excludedSites)) {
      const mergedRules = Array.from(
        new Set([
          ...(replaceAppsOnImport ? [] : excludedSites),
          ...parsed.excludedSites.map((r: string) => normalizeExclusionRule(r)).filter(Boolean)
        ])
      );
      setExcludedSites(mergedRules);
    }

    const msg = replaceAppsOnImport
      ? `Restored ${baseList.length} apps`
      : `Imported ${addedCount} new ${addedCount === 1 ? 'app' : 'apps'} (${sanitized.length - addedCount} skipped)`;
    setBackupStatusMsg({ text: msg });
    showNotification(msg);
  };

  // Drag and drop state for reordering app icons in sidebar dock
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [dragOverAppId, setDragOverAppId] = useState<string | null>(null);

  const handleAppDragStart = (e: React.DragEvent, appId: string) => {
    setDraggedAppId(appId);
    e.dataTransfer.setData('text/plain', appId);
    e.dataTransfer.effectAllowed = 'move';
    if (contextMenu) setContextMenu(null);
  };

  const handleAppDragOver = (e: React.DragEvent, appId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverAppId !== appId) {
      setDragOverAppId(appId);
    }
  };

  const handleAppDragLeave = (e: React.DragEvent) => {
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.parentElement?.contains(related)) {
      return;
    }
    setDragOverAppId(null);
  };

  const handleAppDrop = (e: React.DragEvent, targetAppId: string) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData('text/plain') || draggedAppId;
    if (sourceId && sourceId !== targetAppId) {
      setApps(prev => {
        const fromIdx = prev.findIndex(a => a.id === sourceId);
        const toIdx = prev.findIndex(a => a.id === targetAppId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const copy = [...prev];
        const [moved] = copy.splice(fromIdx, 1);
        copy.splice(toIdx, 0, moved);
        return copy;
      });
      showNotification('App reordered');
    }
    setDraggedAppId(null);
    setDragOverAppId(null);
  };

  const handleAppDragEnd = () => {
    setDraggedAppId(null);
    setDragOverAppId(null);
  };

  // Renders a placeholder dotted square showing exactly where the dragged icon will land
  const renderDropPlaceholder = (targetAppId: string) => (
    <div
      key={`placeholder-${targetAppId}`}
      onDragOver={(e) => handleAppDragOver(e, targetAppId)}
      onDrop={(e) => handleAppDrop(e, targetAppId)}
      className="w-9 h-9 my-0.5 rounded-lg border-2 border-dotted border-blue-400 bg-blue-500/15 flex items-center justify-center transition-all animate-pulse shadow-[0_0_12px_rgba(59,130,246,0.35)] select-none shrink-0 cursor-default"
      title="Drop icon here"
    >
      <div className="w-3.5 h-3.5 rounded border border-dotted border-blue-300/80 bg-blue-400/20" />
    </div>
  );

  // Icon renderer helper
  const renderAppIcon = (app: ConfigApp) => {
    if (app.id === 'keep') {
      return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M9 21h6v-1.5H9V21zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6C7.8 12.16 7 10.63 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z" fill="#FBBF24"/>
        </svg>
      );
    }
    if (app.id === 'messages') {
      return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z" fill="#3B82F6"/>
          <circle cx="8" cy="10" r="1.5" fill="#3B82F6"/>
          <circle cx="12" cy="10" r="1.5" fill="#3B82F6"/>
          <circle cx="16" cy="10" r="1.5" fill="#3B82F6"/>
        </svg>
      );
    }

    try {
      const parsed = new URL(app.url);
      const faviconUrl = `https://www.google.com/s2/favicons?domain=${parsed.hostname}&sz=32`;
      return (
        <img 
          src={faviconUrl} 
          alt={app.name} 
          className="w-4 h-4 rounded object-contain"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      );
    } catch {
      return (
        <div className="w-5 h-5 rounded bg-blue-500/20 text-blue-300 font-bold text-xs flex items-center justify-center">
          {app.name.charAt(0)}
        </div>
      );
    }
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Toast Notification */}
      {statusNotification && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 border border-blue-500/50 text-blue-300 text-xs px-4 py-2 rounded-xl shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-150">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span className="font-semibold">{statusNotification}</span>
        </div>
      )}

      {/* Simulator Frame (Simulates a standard 16:9 Chrome browser window) */}
      <div className="w-full max-w-6xl rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl overflow-hidden relative flex flex-col">
        
        {/* Browser Top Chrome & Toolbar */}
        <div className="bg-slate-900/95 border-b border-slate-800/80 px-4 py-2 flex items-center justify-between text-xs text-slate-400 select-none">
          {/* Window dots */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-rose-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-amber-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-emerald-500/80"></div>
            </div>
            <span className="ml-3 font-medium text-slate-300 flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-blue-400" />
              {activeWebsite === 'doc' && 'Google Docs - Product Specification.gdoc'}
              {activeWebsite === 'portal' && 'Internal Developer Hub & API Docs'}
              {activeWebsite === 'dashboard' && 'Analytics & Operations Dashboard'}
              {activeWebsite === 'outlook' && 'Outlook Mail & My Day (outlook.live.com)'}
              {activeWebsite === 'scheduler' && 'Pavillio - Staff Scheduling & Visit Calendar'}
              {activeWebsite === 'newtab' && 'New Tab (App Tower Override)'}
            </span>
          </div>

          {/* Browser Navigation / Omnibox */}
          <div className="flex-1 max-w-md mx-4">
            <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg px-3 py-1 flex items-center justify-between text-slate-300 text-[11px] font-mono shadow-inner">
              <span className="truncate">
                {activeWebsite === 'doc' && 'https://docs.google.com/document/d/1BxiMVs0XRA5nFMdKvBdBZj_A...'}
                {activeWebsite === 'portal' && 'https://portal.internal.company.net/engineering/specs'}
                {activeWebsite === 'dashboard' && 'https://analytics.workspace.google.com/live/metrics'}
                {activeWebsite === 'outlook' && 'https://outlook.live.com/mail/0/'}
                {activeWebsite === 'scheduler' && 'https://app.pavillio.com/scheduler/calendar'}
                {activeWebsite === 'newtab' && 'chrome://newtab'}
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 ml-2" />
            </div>
          </div>

          {/* Browser Toolbar Icons & EXTENSION ACTION TOGGLE BUTTON */}
          <div className="flex items-center gap-2">
            {/* Website switcher */}
            <div className="flex items-center bg-slate-950/70 p-0.5 rounded-lg border border-slate-800 text-[10px]">
              <button
                onClick={() => setActiveWebsite('doc')}
                className={`px-2 py-0.5 rounded flex items-center gap-1 ${activeWebsite === 'doc' ? 'bg-blue-600 text-white font-medium' : 'hover:text-slate-200'}`}
                title={`Doc Tab - Sidebar: ${!tabCollapsedStates.doc ? 'Visible' : 'Collapsed'}`}
              >
                <span>Doc</span>
                <span className={`w-1 h-1 rounded-full ${!tabCollapsedStates.doc ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
              </button>
              <button
                onClick={() => setActiveWebsite('portal')}
                className={`px-2 py-0.5 rounded flex items-center gap-1 ${activeWebsite === 'portal' ? 'bg-blue-600 text-white font-medium' : 'hover:text-slate-200'}`}
                title={`Portal Tab - Sidebar: ${!tabCollapsedStates.portal ? 'Visible' : 'Collapsed'}`}
              >
                <span>Portal</span>
                <span className={`w-1 h-1 rounded-full ${!tabCollapsedStates.portal ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
              </button>
              <button
                onClick={() => setActiveWebsite('dashboard')}
                className={`px-2 py-0.5 rounded flex items-center gap-1 ${activeWebsite === 'dashboard' ? 'bg-blue-600 text-white font-medium' : 'hover:text-slate-200'}`}
                title={`Dashboard Tab - Sidebar: ${!tabCollapsedStates.dashboard ? 'Visible' : 'Collapsed'}`}
              >
                <span>Dashboard</span>
                <span className={`w-1 h-1 rounded-full ${!tabCollapsedStates.dashboard ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
              </button>
              <button
                onClick={() => setActiveWebsite('outlook')}
                className={`px-2 py-0.5 rounded flex items-center gap-1 ${activeWebsite === 'outlook' ? 'bg-blue-600 text-white font-medium' : 'hover:text-slate-200'}`}
                title={`Outlook Tab - Sidebar: ${!tabCollapsedStates.outlook ? 'Visible' : 'Collapsed'}`}
              >
                <span>Outlook</span>
                <span className={`w-1 h-1 rounded-full ${!tabCollapsedStates.outlook ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
              </button>
              <button
                onClick={() => setActiveWebsite('scheduler')}
                className={`px-2 py-0.5 rounded flex items-center gap-1 ${activeWebsite === 'scheduler' ? 'bg-blue-600 text-white font-medium' : 'hover:text-slate-200'}`}
                title={`Pavillio Scheduler Tab - Sidebar: ${!tabCollapsedStates.scheduler ? 'Visible' : 'Collapsed'}`}
              >
                <span>Scheduler</span>
                <span className={`w-1 h-1 rounded-full ${!tabCollapsedStates.scheduler ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
              </button>
              <button
                onClick={() => setActiveWebsite('newtab')}
                className={`px-2 py-0.5 rounded flex items-center gap-1 ${activeWebsite === 'newtab' ? 'bg-blue-600 text-white font-medium' : 'hover:text-slate-200'}`}
                title={`New Tab - Sidebar: ${!tabCollapsedStates.newtab ? 'Visible' : 'Collapsed'}`}
              >
                <Plus className="w-2.5 h-2.5" />
                <span>New Tab</span>
                <span className={`w-1 h-1 rounded-full ${!tabCollapsedStates.newtab ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
              </button>
            </div>

            {/* EXTENSION ACTION BUTTON IN TOOLBAR (TOGGLE DOCK ON/OFF) */}
            <button
              onClick={toggleDockFromToolbar}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition ${
                !isDockCollapsed
                  ? 'bg-blue-600/20 border-blue-500/50 text-blue-300 shadow-sm shadow-blue-500/20'
                  : 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:text-slate-200'
              }`}
              title={`Click extension toolbar icon to ${isDockCollapsed ? 'expand' : 'collapse'} sidebar for this tab (defaults to collapsed)`}
            >
              <img 
                src={`data:image/png;base64,${ICON_16_B64}`} 
                alt="App Tower Logo" 
                className="w-4 h-4 object-contain rounded-xs shrink-0"
              />
              <span>App Tower ({activeWebsite})</span>
              <span className={`w-1.5 h-1.5 rounded-full ${!isDockCollapsed ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
            </button>
          </div>
        </div>

        {/* Viewport Area: Full-Width Webpage + Universal Floating Rail (Host DOM 100% untouched) */}
        <div 
          ref={viewportRef}
          onClick={() => {
            if (contextMenu) setContextMenu(null);
          }}
          className="relative w-full h-[620px] flex overflow-hidden select-none bg-slate-950"
        >
          {/* Main Web Page Content (True 100% full width, completely untouched by sidebar) */}
          <main className="w-full h-full overflow-y-auto text-slate-200 relative bg-slate-950">
            {/* Universal Floating Rail Status Pill */}
            <div className="absolute top-3.5 right-4 z-20 pointer-events-auto">
              {isActiveSiteExcluded ? (
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-rose-950/90 border border-rose-500/40 text-rose-200 text-[11px] shadow-lg backdrop-blur-md">
                  <Ban className="w-3 h-3 text-rose-400" />
                  <span className="font-medium">Excluded on {activeSiteDomain}</span>
                  <button
                    onClick={handleRestoreActiveSite}
                    className="ml-1 px-2 py-0.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 text-rose-100 font-semibold cursor-pointer transition"
                  >
                    Restore Here
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-700/70 text-slate-300 text-[11px] shadow-lg backdrop-blur-md">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span className="font-medium text-white">Universal Floating Rail</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-slate-400">Host DOM 100% Untouched</span>
                  {isDockCollapsed ? (
                    <button
                      onClick={toggleDockFromToolbar}
                      className="ml-1 text-blue-400 hover:text-blue-300 font-semibold cursor-pointer underline underline-offset-2"
                    >
                      Expand Rail
                    </button>
                  ) : (
                    <button
                      onClick={toggleDockFromToolbar}
                      className="ml-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      Collapse
                    </button>
                  )}
                </div>
              )}
            </div>

            {activeWebsite === 'newtab' ? (
              /* Active New Tab Experience with Wallpapers & Draggable Applets */
              <div 
                className="relative w-full h-full min-h-[600px] flex flex-col items-center justify-center p-6 select-none overflow-hidden"
                style={{
                  backgroundImage: bgType === 'gradient' ? undefined : (
                    bgType === 'bing' ? 'url("https://bing.biturl.top/?resolution=1920&format=image&index=0")' :
                    bgType === 'mountain' ? 'url("https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1920&q=80")' :
                    bgType === 'cosmic' ? 'url("https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=1920&q=80")' :
                    customBgUrl ? `url("${customBgUrl}")` : undefined
                  ),
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }}
              >
                {/* Backdrop tint filter when wallpaper is active (crisp by default, optional blur) */}
                {bgType !== 'gradient' && (
                  <div className={`absolute inset-0 z-0 pointer-events-none transition-all ${blurBg ? 'bg-slate-950/45 backdrop-blur-md' : 'bg-slate-950/20'}`} />
                )}

                {/* Centered Snap-To-Grid Overlay (Visible during widget dragging) */}
                {draggingApplet && gridSnap && (
                  <div 
                    className="absolute inset-0 pointer-events-none z-10 transition-opacity duration-200"
                    style={{
                      backgroundImage: 'radial-gradient(circle, rgba(96, 165, 250, 0.4) 1.25px, transparent 1.25px)',
                      backgroundSize: '20px 20px',
                      backgroundPosition: 'center center'
                    }}
                  >
                    {/* Center Crosshair Guidelines */}
                    <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-gradient-to-b from-transparent via-blue-400/40 to-transparent pointer-events-none" />
                    <div className="absolute left-0 right-0 top-1/2 h-[1px] bg-gradient-to-r from-transparent via-blue-400/40 to-transparent pointer-events-none" />
                  </div>
                )}

                {/* Top Controls Bar */}
                <div className="absolute top-4 left-6 right-6 flex items-center justify-end z-20 pointer-events-none">
                  <div className="pointer-events-auto flex items-center gap-2">
                    <button
                      onClick={() => setIsConfigModalOpen(true)}
                      className="w-9 h-9 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center shadow-lg transition-all hover:rotate-30 cursor-pointer"
                      title="Configure New Tab (Search, Wallpapers, Clock, Weather)"
                    >
                      <Settings className="w-4 h-4 text-blue-400" />
                    </button>
                  </div>
                </div>

                  {/* DRAGGABLE LIVE CLOCK APPLET */}
                  {showClockApplet && (
                    <div
                      style={{
                        left: `${clockPos.x}px`,
                        top: `${clockPos.y}px`,
                        cursor: draggingApplet === 'clock' ? 'grabbing' : 'default'
                      }}
                      onMouseDown={(e) => {
                        if ((e.target as HTMLElement).closest('button, a, input, select, textarea, .clickable')) return;
                        handleStartAppletDrag(e, 'clock');
                      }}
                      className="absolute z-10 w-[240px] bg-slate-900/85 backdrop-blur-xl border border-slate-700/70 hover:border-slate-600 rounded-2xl shadow-2xl overflow-hidden transition-shadow select-none"
                    >
                      {/* Header Drag Handle */}
                      <div
                        onMouseDown={(e) => handleStartAppletDrag(e, 'clock')}
                        className="h-8 px-3 bg-black/25 border-b border-white/5 flex items-center justify-between cursor-grab active:cursor-grabbing text-xs text-slate-400"
                        title="Drag to reposition clock"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-[11px] text-slate-300">
                          <GripVertical className="w-3.5 h-3.5 text-slate-500" />
                          <span>Live Clock</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsConfigModalOpen(true);
                            setTimeout(() => zipInputRef.current?.focus(), 100);
                          }}
                          className="flex items-center gap-1 text-[10.5px] text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 px-2 py-0.5 rounded-full truncate max-w-[120px] transition cursor-pointer"
                          title="Click to configure location / ZIP code"
                        >
                          <MapPin className="w-2.5 h-2.5" />
                          <span className="truncate">{userLocation}</span>
                        </button>
                      </div>
                      <div className="p-3.5 text-center flex flex-col items-center">
                        {(() => {
                          if (resolvedTimezone) {
                            try {
                              const parts = new Intl.DateTimeFormat('en-US', {
                                timeZone: resolvedTimezone,
                                hour: 'numeric',
                                minute: '2-digit',
                                hour12: true
                              }).formatToParts(currentTime);
                              const h = parts.find(p => p.type === 'hour')?.value || '12';
                              const m = parts.find(p => p.type === 'minute')?.value || '00';
                              const ampm = parts.find(p => p.type === 'dayPeriod')?.value?.toUpperCase() || 'AM';
                              return (
                                <div className="text-3xl font-light tracking-tight text-white font-mono flex items-baseline gap-1">
                                  <span>{h}:{m}</span>
                                  <span className="text-xs font-bold text-blue-400">{ampm}</span>
                                </div>
                              );
                            } catch (e) {}
                          }
                          return (
                            <div className="text-3xl font-light tracking-tight text-white font-mono flex items-baseline gap-1">
                              <span>{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).replace(/\s?[AP]M/i, '')}</span>
                              <span className="text-xs font-bold text-blue-400">
                                {currentTime.getHours() >= 12 ? 'PM' : 'AM'}
                              </span>
                            </div>
                          );
                        })()}
                        <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                          {resolvedTimezone ? (
                            (() => {
                              try {
                                return new Intl.DateTimeFormat('en-US', {
                                  timeZone: resolvedTimezone,
                                  weekday: 'long',
                                  month: 'short',
                                  day: 'numeric'
                                }).format(currentTime);
                              } catch (e) {
                                return currentTime.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
                              }
                            })()
                          ) : (
                            currentTime.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* DRAGGABLE LIVE WEATHER APPLET */}
                  {showWeatherApplet && (
                    <div
                      style={{
                        left: `${weatherPos.x}px`,
                        top: `${weatherPos.y}px`,
                        cursor: draggingApplet === 'weather' ? 'grabbing' : 'default'
                      }}
                      onMouseDown={(e) => {
                        if ((e.target as HTMLElement).closest('button, a, input, select, textarea, .clickable')) return;
                        handleStartAppletDrag(e, 'weather');
                      }}
                      className="absolute z-10 w-[240px] bg-slate-900/85 backdrop-blur-xl border border-slate-700/70 hover:border-slate-600 rounded-2xl shadow-2xl overflow-hidden transition-shadow select-none"
                    >
                      {/* Header Drag Handle */}
                      <div
                        onMouseDown={(e) => handleStartAppletDrag(e, 'weather')}
                        className="h-8 px-3 bg-black/25 border-b border-white/5 flex items-center justify-between cursor-grab active:cursor-grabbing text-xs text-slate-400"
                        title="Drag to reposition weather"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-[11px] text-slate-300">
                          <GripVertical className="w-3.5 h-3.5 text-slate-500" />
                          <span>Live Weather</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsConfigModalOpen(true);
                            setTimeout(() => zipInputRef.current?.focus(), 100);
                          }}
                          className="text-[10px] text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 px-2 py-0.5 rounded-full truncate max-w-[110px] transition cursor-pointer"
                          title="Click to configure location / ZIP code"
                        >
                          {userLocation}
                        </button>
                      </div>
                      <div className="p-3.5 space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-500/15 flex items-center justify-center text-amber-400 flex-shrink-0">
                            <CloudSun className="w-6 h-6 text-amber-400" />
                          </div>
                          <div>
                            <div className="text-2xl font-light text-white font-mono leading-none">
                              {userWeather.temp}°F
                            </div>
                            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                              {userWeather.condition}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 pt-2 border-t border-white/5 text-[10.5px] text-slate-400">
                          <span className="flex items-center gap-1">
                            <Wind className="w-3 h-3 text-slate-500" /> {userWeather.wind} mph
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Droplets className="w-3 h-3 text-slate-500" /> {userWeather.humidity}%
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* CENTER CONTENT: SEARCH & SHORTCUTS */}
                  <div className="relative z-10 w-full max-w-lg flex flex-col items-center gap-6 mt-4">
                    {/* Search Form with active Search Provider */}
                    <form 
                      onSubmit={(e) => {
                        e.preventDefault();
                        const input = (e.currentTarget.elements.namedItem('search_query') as HTMLInputElement)?.value;
                        if (!input) return;
                        showNotification(`Searching via ${searchProvider.toUpperCase()}: ${input}`);
                      }}
                      className="w-full"
                    >
                      <div className="flex items-center gap-3 bg-slate-900/90 border border-slate-700/80 hover:border-slate-600 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 rounded-full px-5 py-3 shadow-2xl backdrop-blur-md transition-all">
                        <Search className="w-4 h-4 text-blue-400 flex-shrink-0" />
                        <input 
                          name="search_query"
                          type="text" 
                          placeholder={`Search with ${searchProvider === 'custom' ? 'Custom Engine' : searchProvider.charAt(0).toUpperCase() + searchProvider.slice(1)} or type a URL...`}
                          className="bg-transparent border-none outline-none text-sm text-slate-100 placeholder-slate-500 flex-1 font-sans"
                          autoComplete="off"
                        />
                        <button type="submit" className="w-6 h-6 rounded-full bg-blue-600/20 hover:bg-blue-600/30 flex items-center justify-center text-blue-400 text-xs transition cursor-pointer">
                          ↵
                        </button>
                      </div>
                    </form>

                    <div className="text-[11px] text-emerald-400/90 bg-emerald-950/40 border border-emerald-500/30 px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>App Tower Dock active on New Tab page</span>
                    </div>
                  </div>
                </div>
              ) : activeWebsite === 'outlook' ? (
                /* Outlook Web Mail Simulation with "My Day" side overlay */
                <div className="relative w-full h-full flex flex-col bg-[#0b0f19] select-none overflow-hidden">
                  {/* Outlook Blue Suite Bar */}
                  <div className="h-11 bg-[#0078d4] text-white flex items-center justify-between px-3 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 font-bold text-sm tracking-wide">
                        <Mail className="w-4 h-4 text-white" />
                        <span>Outlook</span>
                      </div>
                      <div className="hidden md:flex items-center bg-white/20 hover:bg-white/30 rounded px-2.5 py-1 text-xs text-white placeholder-white/70 w-64">
                        <Search className="w-3.5 h-3.5 mr-2 text-white/80" />
                        <span className="text-white/80 text-[11px]">Search mail and people</span>
                      </div>
                    </div>

                    {/* Top Right Actions with "My Day" button */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setIsMyDayOpen(!isMyDayOpen)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                          isMyDayOpen 
                            ? 'bg-white text-[#0078d4] shadow-sm font-semibold' 
                            : 'bg-white/15 hover:bg-white/25 text-white'
                        }`}
                        title="Toggle Outlook My Day pane (Calendar & To Do)"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>My Day</span>
                        <span className={`w-1.5 h-1.5 rounded-full ${isMyDayOpen ? 'bg-emerald-500' : 'bg-white/60'}`}></span>
                      </button>
                    </div>
                  </div>

                  {/* Outlook Main Workspace + My Day Overlay Area */}
                  <div className="flex-1 flex overflow-hidden relative">
                    {/* Left icon strip */}
                    <div className="w-11 bg-slate-950 border-r border-slate-800/80 flex flex-col items-center py-3 gap-4 text-slate-400 shrink-0">
                      <button className="text-blue-400 p-1.5 rounded hover:bg-slate-800"><Mail className="w-4 h-4" /></button>
                      <button className="hover:text-white p-1.5 rounded hover:bg-slate-800"><Calendar className="w-4 h-4" /></button>
                      <button className="hover:text-white p-1.5 rounded hover:bg-slate-800"><CheckSquare className="w-4 h-4" /></button>
                    </div>

                    {/* Folder column */}
                    <div className="w-44 bg-slate-900/70 border-r border-slate-800/70 p-2 text-xs space-y-1 text-slate-300 hidden sm:block shrink-0">
                      <div className="font-semibold text-slate-400 px-2 py-1 text-[11px] uppercase tracking-wider">Favorites</div>
                      <div className="bg-blue-600/20 text-blue-300 px-2 py-1 rounded font-medium flex justify-between">
                        <span>Inbox</span>
                        <span className="font-semibold">3</span>
                      </div>
                      <div className="hover:bg-slate-800/60 px-2 py-1 rounded text-slate-400">Sent Items</div>
                      <div className="hover:bg-slate-800/60 px-2 py-1 rounded text-slate-400">Drafts</div>
                      <div className="hover:bg-slate-800/60 px-2 py-1 rounded text-slate-400">Archive</div>
                    </div>

                    {/* Email List */}
                    <div className="w-60 bg-slate-900/40 border-r border-slate-800/60 overflow-y-auto p-2 space-y-1 text-xs shrink-0">
                      <div className="p-2.5 rounded-lg bg-blue-950/40 border border-blue-800/40 text-slate-200">
                        <div className="font-semibold text-blue-300 text-[11.5px] truncate">Engineering Weekly Sync</div>
                        <div className="text-[11px] text-slate-400 truncate">Reminder: Review App Tower v1.9 release...</div>
                        <div className="text-[10px] text-slate-500 mt-1">10:42 AM</div>
                      </div>
                      <div className="p-2.5 rounded-lg hover:bg-slate-800/50 text-slate-300">
                        <div className="font-medium text-[11.5px] truncate">Microsoft 365 Security Alert</div>
                        <div className="text-[11px] text-slate-400 truncate">No action needed for verified accounts.</div>
                        <div className="text-[10px] text-slate-500 mt-1">Yesterday</div>
                      </div>
                      <div className="p-2.5 rounded-lg hover:bg-slate-800/50 text-slate-300">
                        <div className="font-medium text-[11.5px] truncate">Design Team Architecture</div>
                        <div className="text-[11px] text-slate-400 truncate">Side pane layout reservation updates.</div>
                        <div className="text-[10px] text-slate-500 mt-1">Oct 7</div>
                      </div>
                    </div>

                    {/* Reading Pane */}
                    <div className="flex-1 p-5 overflow-y-auto bg-slate-950/50 text-slate-200 min-w-0">
                      <div className="border-b border-slate-800 pb-3">
                        <h2 className="text-base font-semibold text-white">Engineering Weekly Sync • App Tower Sidebar Integration</h2>
                        <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-400">
                          <span className="font-medium text-slate-300">Alex Rivera (Lead Architect)</span>
                          <span>•</span>
                          <span>Today at 10:42 AM</span>
                        </div>
                      </div>
                      <div className="mt-4 text-xs text-slate-300 space-y-3 leading-relaxed">
                        <p>Hi team,</p>
                        <p>
                          We've switched to a <strong>Universal Floating Rail</strong> that leaves the host page's DOM <strong>completely untouched</strong>!
                        </p>
                        <p>
                          Both the main Outlook workspace (reading pane, ribbon, message list) and the <strong>"My Day"</strong> side pane render in their native full layout. Zero margin injection, zero DOM mutations, zero layout shift!
                        </p>
                        <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 text-xs flex flex-col gap-1.5">
                          <div className="flex items-center gap-2 font-medium">
                            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>Universal Floating Rail Architecture:</span>
                          </div>
                          <ul className="list-disc list-inside text-[11px] text-slate-300 space-y-1 ml-1">
                            <li><strong>Host DOM Untouched:</strong> No margin manipulation, no style injection, and no MutationObservers on webpage elements.</li>
                            <li><strong>100% Universal Compatibility:</strong> Works seamlessly on Outlook, Jira, Canvas, GitHub, Docs, and any complex SPA.</li>
                            <li><strong>Sleek Floating Shadow:</strong> Beautiful floating acrylic rail with smooth GPU-accelerated slide-in animation.</li>
                            <li><strong>Tab-Specific & Default Collapsed:</strong> Starts collapsed by default; click the toolbar icon or edge pull-tab to reveal on demand!</li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* OUTLOOK "MY DAY" OVERLAY / SIDE PANE */}
                    {isMyDayOpen && (
                      <div className="w-72 h-full bg-[#151924] border-l border-slate-700/80 flex flex-col shrink-0 z-20 shadow-[-8px_0_24px_rgba(0,0,0,0.5)]">
                        {/* My Day Header with tabs and close button */}
                        <div className="p-3 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/60">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-xs text-white">My Day</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600/20 text-blue-300 font-medium">Calendar & To-Do</span>
                          </div>
                          <button 
                            onClick={() => setIsMyDayOpen(false)}
                            className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 cursor-pointer"
                            title="Close My Day pane"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Calendar Agenda */}
                        <div className="p-3 border-b border-slate-800/60 text-xs space-y-2">
                          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <Calendar className="w-3 h-3 text-blue-400" />
                            <span>Today's Schedule</span>
                          </div>
                          <div className="space-y-1.5 text-[11px]">
                            <div className="p-2 rounded bg-slate-900/90 border border-slate-800">
                              <div className="font-semibold text-slate-200">10:00 AM • Sprint Planning</div>
                              <div className="text-slate-400 text-[10.5px]">Teams Call (Room 4A)</div>
                            </div>
                            <div className="p-2 rounded bg-slate-900/90 border border-slate-800">
                              <div className="font-semibold text-slate-200">1:30 PM • App Tower v1.9 Review</div>
                              <div className="text-slate-400 text-[10.5px]">Outlook My Day verification</div>
                            </div>
                          </div>
                        </div>

                        {/* To-Do Tasks */}
                        <div className="flex-1 p-3 overflow-y-auto text-xs space-y-2">
                          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <CheckSquare className="w-3 h-3 text-emerald-400" />
                            <span>To Do</span>
                          </div>
                          <div className="space-y-1.5 text-[11.5px] text-slate-300">
                            <label className="flex items-center gap-2 p-1.5 rounded hover:bg-slate-800/40 cursor-pointer">
                              <input type="checkbox" defaultChecked className="rounded text-blue-600 accent-blue-500" />
                              <span className="line-through text-slate-500">Update extension to v1.9</span>
                            </label>
                            <label className="flex items-center gap-2 p-1.5 rounded hover:bg-slate-800/40 cursor-pointer">
                              <input type="checkbox" defaultChecked className="rounded text-blue-600 accent-blue-500" />
                              <span className="line-through text-slate-500">Remove sidebar shadow</span>
                            </label>
                            <label className="flex items-center gap-2 p-1.5 rounded hover:bg-slate-800/40 cursor-pointer">
                              <input type="checkbox" defaultChecked className="rounded text-blue-600 accent-blue-500" />
                              <span className="text-emerald-300 font-medium">Verify My Day overlay docking</span>
                            </label>
                          </div>

                          <div className="mt-4 p-2.5 rounded-lg bg-blue-950/40 border border-blue-500/30 text-[10.5px] text-blue-300 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span>Notice: App Tower sidebar never overlays this pane!</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : activeWebsite === 'scheduler' ? (
                /* Pavillio Healthcare Scheduling & Calendar Simulation */
                <div className="relative w-full h-full flex flex-col bg-[#0f172a] select-none overflow-y-auto">
                  {/* Pavillio App Header */}
                  <div className="bg-[#1e293b] border-b border-slate-700/80 px-4 py-3 flex items-center justify-between gap-4 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-500/40 flex items-center justify-center text-teal-400 font-bold text-xs">
                        P
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-bold text-white tracking-tight">Pavillio Scheduling & Visits</h2>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                            EVV & EHR
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">Weekly Caregiver Calendar & Shift Dashboard</p>
                      </div>
                    </div>

                    {/* Filter controls styled as standard Bootstrap input-groups */}
                    <div className="flex items-center gap-2 text-xs">
                      <div className="flex items-center bg-slate-900 border border-slate-700 rounded-lg overflow-hidden text-[11px]">
                        <span className="px-2.5 py-1 text-slate-400 bg-slate-800/80 border-r border-slate-700 font-medium">Week:</span>
                        <span className="px-3 py-1 text-slate-200 font-mono">Oct 12 - Oct 18, 2026</span>
                      </div>

                      <button className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-medium text-xs shadow-sm transition">
                        + Add Shift
                      </button>
                    </div>
                  </div>

                  {/* Verification Banner */}
                  <div className="p-4 pb-2">
                    <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-200 text-xs flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-emerald-300">Clean Isolation Verified — Calendar Boxes Restored</div>
                        <p className="text-[11px] text-emerald-100/90 mt-0.5 leading-relaxed">
                          All extension UI CSS is now strictly encapsulated inside Shadow DOM and removed from host-page content scripts. 
                          Pavillio's calendar boxes, input groups, date pickers, and rightmost weekend day columns render with 100% native styling and zero CSS collision, both when App Tower is open and when collapsed!
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 7-Day Calendar Grid */}
                  <div className="flex-1 p-4 pt-2 flex flex-col min-h-0">
                    <div className="grid grid-cols-7 gap-2 flex-1">
                      {[
                        { day: 'Mon', date: 'Oct 12', shifts: [{ time: '8:00 AM - 1:00 PM', client: 'Alice M. (PCA)', color: 'border-blue-500/50 bg-blue-950/40 text-blue-200' }, { time: '2:00 PM - 6:00 PM', client: 'Robert D. (Respite)', color: 'border-teal-500/50 bg-teal-950/40 text-teal-200' }] },
                        { day: 'Tue', date: 'Oct 13', shifts: [{ time: '9:00 AM - 3:00 PM', client: 'Helen W. (Homemaker)', color: 'border-indigo-500/50 bg-indigo-950/40 text-indigo-200' }] },
                        { day: 'Wed', date: 'Oct 14', shifts: [{ time: '8:00 AM - 12:30 PM', client: 'Alice M. (PCA)', color: 'border-blue-500/50 bg-blue-950/40 text-blue-200' }, { time: '1:30 PM - 5:30 PM', client: 'David K. (Nursing)', color: 'border-amber-500/50 bg-amber-950/40 text-amber-200' }] },
                        { day: 'Thu', date: 'Oct 15', shifts: [{ time: '10:00 AM - 4:00 PM', client: 'Helen W. (Homemaker)', color: 'border-indigo-500/50 bg-indigo-950/40 text-indigo-200' }] },
                        { day: 'Fri', date: 'Oct 16', shifts: [{ time: '8:00 AM - 2:00 PM', client: 'Alice M. (PCA)', color: 'border-blue-500/50 bg-blue-950/40 text-blue-200' }, { time: '3:00 PM - 7:00 PM', client: 'Robert D. (Respite)', color: 'border-teal-500/50 bg-teal-950/40 text-teal-200' }] },
                        { day: 'Sat', date: 'Oct 17', shifts: [{ time: '10:00 AM - 2:00 PM', client: 'Weekend On-Call', color: 'border-purple-500/50 bg-purple-950/40 text-purple-200' }] },
                        { day: 'Sun', date: 'Oct 18', shifts: [{ time: '11:00 AM - 3:00 PM', client: 'Weekend Visit (PCA)', color: 'border-teal-500/50 bg-teal-950/40 text-teal-200' }] },
                      ].map((col, idx) => (
                        <div
                          key={col.day}
                          className="flex flex-col bg-slate-900/90 rounded-xl border border-slate-800 p-2 text-xs shadow-sm"
                        >
                          {/* Column Header */}
                          <div className="pb-2 mb-2 border-b border-slate-800 flex items-center justify-between">
                            <span className="font-bold text-slate-200 text-xs">{col.day}</span>
                            <span className="text-[11px] text-slate-400 font-mono">{col.date}</span>
                          </div>

                          {/* Shift Blocks inside Day Box */}
                          <div className="space-y-2 flex-1">
                            {col.shifts.map((shift, sIdx) => (
                              <div
                                key={sIdx}
                                className={`p-2 rounded-lg border text-[11px] leading-snug space-y-0.5 ${shift.color}`}
                              >
                                <div className="font-semibold">{shift.client}</div>
                                <div className="text-[10px] opacity-80 font-mono">{shift.time}</div>
                              </div>
                            ))}
                            {col.shifts.length === 1 && (
                              <div className="h-16 rounded-lg border border-dashed border-slate-800/80 flex items-center justify-center text-slate-600 text-[10px]">
                                Open Slot
                              </div>
                            )}
                          </div>

                          {/* Footer Tag */}
                          <div className="pt-2 mt-auto text-[10px] text-slate-500 text-right">
                            {idx === 6 ? 'Rightmost Column (Flush)' : `${col.shifts.length} Visits`}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
              /* Document / Portal Content Mock */
              <div className="max-w-3xl mx-auto space-y-6">
                <div className="border-b border-slate-800/80 pb-4 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-mono text-blue-400 uppercase tracking-wider">Browser Feature Guide</span>
                    <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
                      Mobile vs Desktop User-Agent Switching
                    </h1>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                      {apps.length} Apps Active
                    </span>
                  </div>
                </div>

                {/* Informative interactive card explaining User-Agent */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-blue-400 font-semibold text-sm">
                    <Sparkles className="w-4 h-4" />
                    <span>How Websites Detect Mobile vs Desktop:</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-300">
                    <div className="p-3 rounded-lg bg-slate-950/70 border border-blue-900/30 space-y-1.5">
                      <span className="font-semibold text-blue-300 flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5" /> Desktop User-Agent
                      </span>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        Sends <code className="text-blue-300 bg-slate-900 px-1 py-0.5 rounded font-mono">User-Agent: Chrome (Windows 64-bit)</code> and <code className="text-blue-300 bg-slate-900 px-1 py-0.5 rounded font-mono">Sec-CH-UA-Mobile: ?0</code>.
                        Websites like Google Messages render their dual-pane desktop web client.
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-950/70 border border-emerald-900/30 space-y-1.5">
                      <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5" /> Mobile User-Agent
                      </span>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        Sends <code className="text-emerald-300 bg-slate-900 px-1 py-0.5 rounded font-mono">User-Agent: Linux; Android Pixel Mobile</code> and <code className="text-emerald-300 bg-slate-900 px-1 py-0.5 rounded font-mono">Sec-CH-UA-Mobile: ?1</code> via declarativeNetRequest.
                        Websites automatically switch to their dedicated mobile layout!
                      </p>
                    </div>
                  </div>
                </div>

                <div className="prose prose-invert text-xs space-y-4 text-slate-300 leading-relaxed">
                  <p>
                    When you edit an app icon and toggle the <strong>Desktop vs Mobile slider</strong>, the extension configures network rules to send that device's User-Agent on all requests and reloads the window.
                  </p>
                  <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 text-xs space-y-2">
                    <div className="font-semibold text-slate-200">Try it out in the simulation:</div>
                    <ul className="list-disc list-inside space-y-1 text-slate-400 text-[11.5px]">
                      <li>Right-click <strong>Google Messages</strong> in the sidebar dock, click <strong>Edit app & URL...</strong></li>
                      <li>Toggle the slider to <strong>Mobile View</strong> and click <strong>Save Changes</strong>.</li>
                      <li>Notice how Google Messages reloads from the wide dual-pane desktop view into the dedicated single-pane mobile phone interface!</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </main>

          {/* SLEEK FLOATING EDGE PULL-TAB (Centered vertically on sidebar, draggable vertically to slide, zero drop shadow) */}
          {!isActiveSiteExcluded && isDockCollapsed && (
            <div
              onMouseDown={(e) => {
                if (e.button !== 0) return;
                setIsDraggingTab(true);
                hasDraggedTabRef.current = false;
                tabDragStartRef.current = {
                  startY: e.clientY,
                  initialTop: dockTop
                };
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (hasDraggedTabRef.current) {
                  hasDraggedTabRef.current = false;
                  return;
                }
                toggleDockFromToolbar();
              }}
              style={{ 
                backgroundColor: dockColor,
                top: `${dockTop + (dockHeight / 2)}px`,
                transform: 'translateY(-50%)',
                boxShadow: 'none',
                filter: 'none',
                transition: isDraggingTab
                  ? 'width 0.15s ease, background-color 0.15s ease, border-color 0.15s ease'
                  : 'top 0.22s cubic-bezier(0.16, 1, 0.3, 1), width 0.15s ease, background-color 0.15s ease, border-color 0.15s ease'
              }}
              className={`absolute right-0 w-3.5 hover:w-5 h-14 rounded-l-xl border border-r-0 border-white/15 hover:border-blue-500/50 text-slate-400 hover:text-blue-400 flex flex-col items-center justify-center gap-1 z-30 select-none group ${
                isDraggingTab ? 'cursor-grabbing w-5 border-blue-500/60 bg-slate-800' : 'cursor-grab hover:bg-white/10'
              }`}
              title="App Tower Tab (Click to expand sidebar, drag vertically to slide)"
            >
              {/* Grip Dots */}
              <div className="flex flex-col items-center gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                <span className="w-1 h-1 rounded-full bg-slate-400 group-hover:bg-blue-400" />
                <span className="w-1 h-1 rounded-full bg-slate-400 group-hover:bg-blue-400" />
              </div>
              <span className="text-[10px] font-bold group-hover:-translate-x-0.5 transition-transform leading-none">‹</span>
            </div>
          )}

          {/* UNIVERSAL FLOATING RAIL (Floating island: grows/shrinks with apps, draggable edge & top handle, transparent where no icons, zero drop shadow) */}
          {!isActiveSiteExcluded && (
          <aside
            ref={dockRef}
            style={{
              width: `${dockWidth}px`,
              backgroundColor: dockColor,
              top: `${dockTop}px`,
              transform: isDockCollapsed ? 'translateX(100%)' : 'translateX(0)',
              opacity: isDockCollapsed ? 0 : 1,
              pointerEvents: isDockCollapsed ? 'none' : 'auto',
              boxShadow: 'none',
              filter: 'none',
              transition: isDraggingDock
                ? 'none'
                : 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease, background-color 0.15s ease'
            }}
            className={`absolute right-0 h-auto max-h-[calc(100%-20px)] border border-r-0 border-white/10 rounded-l-2xl flex flex-col items-center py-2 z-40 select-none ${
              isDraggingDock ? 'cursor-grabbing' : ''
            }`}
          >
            {/* Draggable Left Edge (Slide visible sidebar up and down) */}
            <div
              onMouseDown={(e) => {
                if (e.button !== 0) return;
                setIsDraggingDock(true);
                dockDragStartRef.current = {
                  startY: e.clientY,
                  initialTop: dockTop
                };
                e.preventDefault();
                e.stopPropagation();
              }}
              className="absolute left-0 top-0 w-2.5 h-full cursor-ns-resize hover:bg-sky-400/25 active:bg-sky-400/40 rounded-l-2xl z-20 group"
              title="Drag edge to slide sidebar up/down"
            >
              <div className="w-[2px] h-6 bg-slate-500/40 group-hover:bg-sky-400 rounded-full mx-auto my-auto absolute top-1/2 -translate-y-1/2 left-0.5 transition-colors" />
            </div>

            {/* Draggable Top Handle (3 dots / grip) */}
            <div
              onMouseDown={(e) => {
                if (e.button !== 0) return;
                setIsDraggingDock(true);
                dockDragStartRef.current = {
                  startY: e.clientY,
                  initialTop: dockTop
                };
                e.preventDefault();
                e.stopPropagation();
              }}
              className="w-full flex items-center justify-center py-0.5 mb-1 cursor-ns-resize text-slate-500 hover:text-sky-400 select-none group"
              title="Drag to slide sidebar up/down"
            >
              <div className="flex gap-1 items-center px-2 py-0.5 rounded-full group-hover:bg-slate-800/60 transition">
                <span className="w-1 h-1 rounded-full bg-current opacity-70 group-hover:opacity-100" />
                <span className="w-1 h-1 rounded-full bg-current opacity-70 group-hover:opacity-100" />
                <span className="w-1 h-1 rounded-full bg-current opacity-70 group-hover:opacity-100" />
              </div>
            </div>

            {/* Top Collapse Toggle Button */}
            <div className="flex flex-col items-center w-full mb-1.5">
              <button
                onClick={toggleDockFromToolbar}
                className="w-6 h-6 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
                title="Collapse Floating Rail (or click toolbar icon)"
              >
                <PanelRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* App Icons (Vertical Stack - dynamically grows or shrinks) */}
            <div 
              style={{
                width: `${dockWidth}px`,
                opacity: isDockCollapsed ? 0 : 1,
                transition: 'opacity 0.2s ease'
              }}
              onDragLeave={(e) => {
                const related = e.relatedTarget as Node | null;
                if (!related || !e.currentTarget.contains(related)) {
                  setDragOverAppId(null);
                }
              }}
              className="flex flex-col items-center gap-2"
            >
              {apps.map((app, index) => {
                const isActive = activeAppId === app.id;
                const isBeingDragged = draggedAppId === app.id;
                const isDragTarget = dragOverAppId === app.id && draggedAppId !== null && draggedAppId !== app.id;
                const fromIdx = draggedAppId ? apps.findIndex(a => a.id === draggedAppId) : -1;
                const showPlaceholderBefore = isDragTarget && fromIdx > index;
                const showPlaceholderAfter = isDragTarget && fromIdx < index;

                return (
                  <React.Fragment key={app.id}>
                    {/* Placeholder dotted square before icon when moving upwards */}
                    {showPlaceholderBefore && renderDropPlaceholder(app.id)}

                    <div className="relative group flex items-center justify-center">
                      <button
                        draggable
                        onDragStart={(e) => handleAppDragStart(e, app.id)}
                        onDragOver={(e) => handleAppDragOver(e, app.id)}
                        onDragLeave={handleAppDragLeave}
                        onDrop={(e) => handleAppDrop(e, app.id)}
                        onDragEnd={handleAppDragEnd}
                        onClick={() => {
                          if (activeAppId === app.id) {
                            setActiveAppId(null);
                          } else {
                            setActiveAppId(app.id);
                            showNotification(`Opened ${app.name} (${app.isMobile ? 'Mobile UA' : 'Desktop UA'})`);
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const viewportRect = viewportRef.current?.getBoundingClientRect() || { top: 0 };
                          setContextMenu({
                            app,
                            topPos: Math.max(12, rect.top - viewportRect.top)
                          });
                        }}
                        className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-default ${
                          isBeingDragged
                            ? 'opacity-30 scale-90 border border-blue-400/50'
                            : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
                        }`}
                      >
                        {renderAppIcon(app)}
                      </button>

                      {/* Instant Hover Badge positioned to the left of app icon */}
                      <div className="pointer-events-none absolute right-[calc(100%+8px)] top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-150 transform translate-x-1 group-hover:translate-x-0 z-50 bg-[#1e222d] text-slate-100 text-[11px] font-medium px-2 py-1 rounded-md whitespace-nowrap shadow-xl border border-white/10">
                        {app.name} ({app.isMobile ? 'Mobile' : 'Desktop'} • Drag to re-order)
                      </div>
                    </div>

                    {/* Placeholder dotted square after icon when moving downwards */}
                    {showPlaceholderAfter && renderDropPlaceholder(app.id)}
                  </React.Fragment>
                );
              })}

              {/* WHITE PLUS ICON AT BOTTOM OF ICON LIST (NO BACKGROUND, PURE WHITE SYMBOL) */}
              <div className="relative group flex items-center justify-center">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setContextMenu(null);
                    openAddAppModal();
                  }}
                  className="mt-1 w-8 h-8 flex items-center justify-center cursor-default transition-transform duration-150 hover:scale-125 opacity-90 hover:opacity-100"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    boxShadow: 'none'
                  }}
                >
                  <Plus className="w-5 h-5 text-white" strokeWidth={2.6} />
                </button>
                <div className="pointer-events-none absolute right-[calc(100%+8px)] top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-150 transform translate-x-1 group-hover:translate-x-0 z-50 bg-[#1e222d] text-slate-100 text-[11px] font-medium px-2 py-1 rounded-md whitespace-nowrap shadow-xl border border-white/10">
                  Add App to Sidebar
                </div>
              </div>

              {/* EXTENSION SETTINGS GEAR BUTTON */}
              <div className="relative group flex items-center justify-center">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setContextMenu(null);
                    setIsSettingsModalOpen(true);
                  }}
                  className="mt-0.5 w-8 h-8 flex items-center justify-center cursor-default transition-all duration-150 text-slate-400 group-hover:text-white"
                >
                  <Settings className="w-4 h-4 transition-transform duration-200 group-hover:rotate-45" />
                </button>
                {/* Instant Hover Badge positioned to the left of the gear icon */}
                <div className="pointer-events-none absolute right-[calc(100%+8px)] top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-150 transform translate-x-1 group-hover:translate-x-0 z-50 bg-[#1e222d] text-slate-100 text-[11px] font-medium px-2 py-1 rounded-md whitespace-nowrap shadow-xl border border-white/10">
                  Sidebar & Tab Settings
                </div>
              </div>
            </div>
          </aside>
          )}

          {/* RIGHT-CLICK CONTEXT MENU */}
          {contextMenu && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                top: `${contextMenu.topPos}px`,
                right: `${dockWidth + 8}px`
              }}
              className="absolute z-50 min-w-[210px] bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl p-1.5 text-xs text-slate-200 select-none animate-in fade-in duration-100"
            >
              <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <span className="truncate max-w-[110px]">{contextMenu.app.name}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                  contextMenu.app.isMobile ? 'bg-emerald-500/20 text-emerald-300' : 'bg-blue-500/20 text-blue-300'
                }`}>
                  {contextMenu.app.isMobile ? 'Mobile UA' : 'Desktop UA'}
                </span>
              </div>
              <div className="h-[1px] bg-slate-800 my-0.5"></div>

              {/* EDIT APP & URL */}
              <button
                onClick={() => {
                  const targetApp = contextMenu.app;
                  setContextMenu(null);
                  openEditAppModal(targetApp);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-600/20 hover:text-white transition text-left group"
              >
                <Edit3 className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-400" />
                <span className="font-medium">Edit app & User-Agent...</span>
              </button>

              {/* RESET BOUNDS */}
              <button
                onClick={() => resetBoundsForApp(contextMenu.app)}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-600/20 hover:text-white transition text-left group"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-400" />
                <span className="font-medium">Reset size & location</span>
              </button>

              <div className="h-[1px] bg-slate-800 my-0.5"></div>

              {/* REMOVE APP */}
              <button
                onClick={() => handleRemoveApp(contextMenu.app)}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-600/20 hover:text-rose-300 text-rose-400 transition text-left group"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove from dock</span>
              </button>

              <div className="h-[1px] bg-slate-800 my-0.5"></div>

              {/* HIDE ON CURRENT DOMAIN */}
              {isActiveHttpSite && activeSiteDomain && (
                <button
                  onClick={() => handleAddExclusionRule(activeSiteDomain, false)}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-600/20 hover:text-rose-300 text-rose-400 transition text-left group"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span className="truncate">Hide on {activeSiteDomain}</span>
                </button>
              )}

              {/* EXTENSION SETTINGS */}
              <button
                onClick={() => {
                  setContextMenu(null);
                  setIsSettingsModalOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-blue-600/20 hover:text-white transition text-left group"
              >
                <Settings className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-400" />
                <span className="font-medium">Sidebar & Tab Settings...</span>
              </button>
            </div>
          )}

          {/* SIDEBAR & EXTENSION SETTINGS MODAL */}
          {isSettingsModalOpen && (
            <div 
              onClick={() => setIsSettingsModalOpen(false)}
              className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150 select-none"
            >
              <div 
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md max-h-[92%] overflow-y-auto bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl p-5 space-y-4 text-xs text-slate-200"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2 font-bold text-sm text-white">
                    <Settings className="w-4 h-4 text-blue-400" />
                    <span>Sidebar & Tab Settings</span>
                  </div>
                  <button 
                    onClick={() => setIsSettingsModalOpen(false)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Sidebar Width Slider */}
                <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200 text-xs">Sidebar Width</span>
                    <span className="text-[11px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md font-mono">
                      {dockWidth}px
                    </span>
                  </div>
                  <input 
                    type="range"
                    min="36"
                    max="72"
                    value={dockWidth}
                    onChange={(e) => setDockWidth(parseInt(e.target.value, 10))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                    <span>36px (Slim)</span>
                    <span>44px (Default)</span>
                    <span>72px (Wide)</span>
                  </div>
                </div>

                {/* Sidebar Color */}
                <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="font-semibold text-slate-200 text-xs block">Sidebar Color</span>
                  <div className="flex items-center gap-2">
                    {[
                      { name: 'Obsidian', color: '#12141a' },
                      { name: 'Navy', color: '#0f172a' },
                      { name: 'Charcoal', color: '#18181b' },
                      { name: 'Black', color: '#000000' },
                      { name: 'Slate', color: '#1e293b' },
                      { name: 'Indigo', color: '#151226' },
                    ].map(item => (
                      <button
                        key={item.color}
                        onClick={() => setDockColor(item.color)}
                        style={{ backgroundColor: item.color }}
                        className={`w-6 h-6 rounded-lg border transition-transform cursor-pointer ${
                          dockColor === item.color ? 'border-blue-400 scale-110 shadow-md shadow-blue-500/20 ring-1 ring-blue-400' : 'border-white/10 hover:scale-105'
                        }`}
                        title={item.name}
                      />
                    ))}
                    <div className="relative w-6 h-6 rounded-lg border border-dashed border-slate-600 flex items-center justify-center overflow-hidden cursor-pointer" title="Custom color">
                      <input 
                        type="color" 
                        value={dockColor} 
                        onChange={(e) => setDockColor(e.target.value)}
                        className="absolute -top-2 -left-2 w-10 h-10 opacity-0 cursor-pointer" 
                      />
                      <span className="text-[10px] text-slate-400">+</span>
                    </div>
                  </div>
                </div>

                {/* Excluded Domains & Pages */}
                <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200 text-xs">Excluded Domains & Pages</span>
                    <span className="text-[10px] font-semibold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md">
                      {excludedSites.length} {excludedSites.length === 1 ? 'rule' : 'rules'}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-400">
                    Hide the floating rail and edge tab on specific sites or pages.
                  </p>
                  {isActiveHttpSite && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddExclusionRule(activeSiteDomain, false)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[11px] font-medium transition cursor-pointer"
                      >
                        Hide on {activeSiteDomain}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddExclusionRule(activeSitePageRule, true)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[11px] font-medium transition cursor-pointer"
                      >
                        Exclude This Page
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={excludeInputVal}
                      onChange={(e) => setExcludeInputVal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddExclusionRule(excludeInputVal, false);
                          setExcludeInputVal('');
                        }
                      }}
                      placeholder="e.g. github.com or site.com/docs/*"
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 outline-none focus:border-blue-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        handleAddExclusionRule(excludeInputVal, false);
                        setExcludeInputVal('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[11px] transition cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {excludedSites.length === 0 ? (
                      <div className="text-[10.5px] text-slate-500 italic">No excluded pages or domains.</div>
                    ) : (
                      excludedSites.map((rule) => (
                        <div key={rule} className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-black/30 border border-white/5 text-[11px]">
                          <span className="text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded bg-white/10 text-slate-400 shrink-0">
                            {rule.includes('/') ? 'Page' : 'Domain'}
                          </span>
                          <span className="flex-1 truncate font-mono text-slate-200">{rule}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveExclusionRule(rule)}
                            className="text-slate-400 hover:text-rose-400 cursor-pointer px-1"
                            title={`Remove ${rule}`}
                          >
                            &times;
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Export & Import Apps Backup */}
                <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200 text-xs">Backup & Transfer Apps</span>
                    <span className="text-[10px] font-semibold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md">
                      {apps.length} {apps.length === 1 ? 'app' : 'apps'}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-400">
                    Export your apps list and exclusions to reinstall or set up on another computer.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportBackupFile}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-[11px] font-semibold transition cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Export (.json)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyBackupJson}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-medium transition cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (importFileInputRef.current) {
                          importFileInputRef.current.value = '';
                          importFileInputRef.current.click();
                        }
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-medium transition cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Import File</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPasteBackupBox(prev => !prev)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-medium transition cursor-pointer"
                    >
                      Paste JSON
                    </button>
                  </div>
                  <input
                    ref={importFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const text = typeof reader.result === 'string' ? reader.result : '';
                        handleImportBackupJson(text);
                      };
                      reader.readAsText(file);
                    }}
                  />
                  <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={replaceAppsOnImport}
                      onChange={(e) => setReplaceAppsOnImport(e.target.checked)}
                    />
                    <span>Replace existing apps on import</span>
                  </label>
                  {showPasteBackupBox && (
                    <div className="space-y-1.5 pt-1">
                      <textarea
                        value={pasteBackupText}
                        onChange={(e) => setPasteBackupText(e.target.value)}
                        placeholder="Paste exported App Tower JSON here..."
                        className="w-full min-h-[70px] bg-slate-900 border border-slate-700 rounded-lg p-2 text-[10.5px] font-mono text-slate-100 outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleImportBackupJson(pasteBackupText)}
                        className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[11px] transition cursor-pointer"
                      >
                        Import Pasted JSON
                      </button>
                    </div>
                  )}
                  {backupStatusMsg && (
                    <div className={`text-[11px] font-medium ${backupStatusMsg.isError ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {backupStatusMsg.text}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setIsSettingsModalOpen(false)}
                  className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-xs shadow-lg shadow-blue-600/30 transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* NEW TAB CONFIGURATION MODAL (Pops up on right side underneath gear icon, movable, no background blur) */}
          {isConfigModalOpen && (
            <>
              {/* Invisible click catcher without background blur */}
              <div 
                onClick={() => setIsConfigModalOpen(false)}
                className="absolute inset-0 z-40 bg-transparent"
              />

              <div 
                onClick={(e) => e.stopPropagation()}
                style={{
                  top: `${configModalPos.top}px`,
                  right: `${configModalPos.right}px`
                }}
                className="absolute z-50 w-[420px] max-w-[calc(100%-32px)] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl space-y-4 text-xs text-slate-200 max-h-[85%] flex flex-col overflow-hidden animate-in fade-in duration-150 select-none"
              >
                {/* Draggable Modal Header */}
                <div 
                  onMouseDown={(e) => {
                    if ((e.target as HTMLElement).closest('button')) return;
                    e.preventDefault();
                    setIsDraggingConfigModal(true);
                    configModalDragStart.current = {
                      startX: e.clientX,
                      startY: e.clientY,
                      initRight: configModalPos.right,
                      initTop: configModalPos.top
                    };
                  }}
                  className="px-4 py-3 bg-slate-950/40 border-b border-slate-800 flex items-center justify-between cursor-grab active:cursor-grabbing"
                  title="Drag to move settings window"
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-white">
                    <GripVertical className="w-3.5 h-3.5 text-slate-500" />
                    <Settings className="w-4 h-4 text-blue-400" />
                    <span>New Tab Configuration</span>
                  </div>
                  <button 
                    onClick={() => setIsConfigModalOpen(false)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-4 pt-0 space-y-4 overflow-y-auto">
                {/* Blur Wallpaper Toggle */}
                <div className="space-y-1.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-200 text-xs block">Blur Wallpaper Image</span>
                      <span className="text-[10.5px] text-slate-400">Soft frosted glass effect (off for crisp high-def photos)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !blurBg;
                        setBlurBg(next);
                        try {
                          localStorage.setItem('app_tower_blur_bg', String(next));
                        } catch (e) {}
                        showNotification(next ? 'Wallpaper blur enabled' : 'Wallpaper blur disabled (crisp)');
                      }}
                      className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                        blurBg ? 'bg-blue-600 justify-end' : 'bg-slate-700 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-md"></span>
                    </button>
                  </div>
                </div>

                {/* 1. Search Provider */}
                <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="font-semibold text-slate-200 text-xs block">Search Provider</span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'google', label: 'Google' },
                      { id: 'duckduckgo', label: 'DuckDuckGo' },
                      { id: 'bing', label: 'Bing' },
                      { id: 'ecosia', label: 'Ecosia' },
                      { id: 'brave', label: 'Brave' },
                      { id: 'custom', label: 'Custom' }
                    ].map(prov => (
                      <button
                        key={prov.id}
                        type="button"
                        onClick={() => setSearchProvider(prov.id as any)}
                        className={`py-1.5 px-2 rounded-lg border text-xs font-medium text-center transition cursor-pointer ${
                          searchProvider === prov.id
                            ? 'bg-blue-600/20 border-blue-500 text-blue-300 font-semibold shadow-sm'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {prov.label}
                      </button>
                    ))}
                  </div>
                  {searchProvider === 'custom' && (
                    <div className="mt-2 space-y-1">
                      <label className="text-[10.5px] text-slate-400">Custom URL (use <code>{'{q}'}</code> for query):</label>
                      <input 
                        type="text"
                        value={customSearchUrl}
                        onChange={(e) => setCustomSearchUrl(e.target.value)}
                        placeholder="https://kagi.com/search?q={q}"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-blue-500"
                      />
                    </div>
                  )}
                </div>

                {/* 2. Background Image */}
                <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="font-semibold text-slate-200 text-xs block">Background Wallpaper</span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'gradient', label: 'Obsidian Glow' },
                      { id: 'bing', label: 'Bing Daily Rotation' },
                      { id: 'mountain', label: 'Misty Mountains' },
                      { id: 'cosmic', label: 'Deep Nebula' },
                      { id: 'custom', label: 'Custom URL' }
                    ].map(bg => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setBgType(bg.id as any)}
                        className={`py-1.5 px-2 rounded-lg border text-xs font-medium text-center transition cursor-pointer ${
                          bgType === bg.id
                            ? 'bg-blue-600/20 border-blue-500 text-blue-300 font-semibold shadow-sm'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {bg.label}
                      </button>
                    ))}
                  </div>
                  {bgType === 'custom' && (
                    <div className="mt-2 space-y-1">
                      <label className="text-[10.5px] text-slate-400">Custom Image URL:</label>
                      <input 
                        type="url"
                        value={customBgUrl}
                        onChange={(e) => setCustomBgUrl(e.target.value)}
                        placeholder="https://example.com/wallpaper.jpg"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-blue-500"
                      />
                    </div>
                  )}
                </div>

                {/* 3. Live Clock Applet Toggle */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div>
                    <span className="font-semibold text-slate-200 text-xs block">Live Clock Applet</span>
                    <span className="text-[10.5px] text-slate-400">Draggable modal with IP/location time</span>
                  </div>
                  <button
                    onClick={() => setShowClockApplet(!showClockApplet)}
                    className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                      showClockApplet ? 'bg-blue-600 justify-end' : 'bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-md"></span>
                  </button>
                </div>

                {/* 4. Live Weather Applet Toggle */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div>
                    <span className="font-semibold text-slate-200 text-xs block">Live Weather Applet</span>
                    <span className="text-[10.5px] text-slate-400">Draggable modal with IP/location or custom ZIP weather</span>
                  </div>
                  <button
                    onClick={() => setShowWeatherApplet(!showWeatherApplet)}
                    className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                      showWeatherApplet ? 'bg-blue-600 justify-end' : 'bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-md"></span>
                  </button>
                </div>

                {/* 5. Snap to Centered Grid Setting */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div>
                    <span className="font-semibold text-slate-200 text-xs block">Snap to Centered Grid</span>
                    <span className="text-[10.5px] text-slate-400">Snaps widgets to a 20px grid centered on the page</span>
                  </div>
                  <button
                    onClick={() => {
                      const next = !gridSnap;
                      setGridSnap(next);
                      showNotification(next ? 'Grid snap enabled (20px centered)' : 'Freeform dragging enabled');
                    }}
                    className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                      gridSnap ? 'bg-blue-600 justify-end' : 'bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-md"></span>
                  </button>
                </div>

                {/* 5. Location & Weather ZIP Code Setting */}
                <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div>
                    <span className="font-semibold text-slate-200 text-xs block">Location & Weather ZIP Code</span>
                    <span className="text-[10.5px] text-slate-400 leading-relaxed block mt-0.5">
                      Set your US ZIP code (or postal code) to pinpoint your exact local weather forecast and clock timezone, especially if your internet provider gives an inaccurate location.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <input 
                      ref={zipInputRef}
                      type="text" 
                      value={zipInputVal}
                      onChange={(e) => setZipInputVal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const val = zipInputVal.trim();
                          setCustomZip(val);
                          try {
                            localStorage.setItem('app_tower_custom_zip', val);
                          } catch (err) {}
                          showNotification(val ? `Applying ZIP ${val}` : 'Reset to Auto IP');
                        }
                      }}
                      placeholder="e.g. 90210 or 10001 (Blank for Auto IP)"
                      maxLength={20}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 font-mono outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = zipInputVal.trim();
                        setCustomZip(val);
                        try {
                          localStorage.setItem('app_tower_custom_zip', val);
                        } catch (err) {}
                        showNotification(val ? `Applying ZIP ${val}` : 'Reset to Auto IP');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition cursor-pointer shrink-0"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZipInputVal('');
                        setCustomZip('');
                        try {
                          localStorage.removeItem('app_tower_custom_zip');
                        } catch (err) {}
                        showNotification('Reset to Auto IP');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition cursor-pointer shrink-0"
                      title="Reset to automatic IP detection"
                    >
                      Auto IP
                    </button>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-black/30 border border-white/5 text-[11px] text-slate-400">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${
                      zipStatusType === 'loading' ? 'bg-amber-400 animate-pulse' :
                      zipStatusType === 'custom' ? 'bg-emerald-400' :
                      zipStatusType === 'error' ? 'bg-rose-400' :
                      'bg-blue-400'
                    }`} />
                    <span className="truncate">{zipStatusText}</span>
                  </div>
                </div>

                {/* 5. Extension Setting: New Tab Override */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div>
                    <span className="font-semibold text-slate-200 text-xs block">New Tab Override</span>
                    <span className="text-[10.5px] text-slate-400">Disabled by default per extension setting</span>
                  </div>
                  <button
                    onClick={() => {
                      const next = !newTabOverrideEnabled;
                      setNewTabOverrideEnabled(next);
                      showNotification(next ? 'New Tab Override Enabled' : 'New Tab Override Disabled');
                    }}
                    className={`w-10 h-5 flex items-center rounded-full p-0.5 transition-colors cursor-pointer ${
                      newTabOverrideEnabled ? 'bg-blue-600 justify-end' : 'bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-md"></span>
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => {
                      setClockPos({ x: 24, y: 28 });
                      setWeatherPos({ x: 24, y: 175 });
                      setConfigModalPos({ right: 20, top: 48 });
                      try {
                        localStorage.removeItem('app_tower_sim_clock_pos');
                        localStorage.removeItem('app_tower_sim_weather_pos');
                      } catch (e) {}
                      showNotification('Applet positions reset');
                    }}
                    className="text-slate-400 hover:text-slate-200 text-xs underline cursor-pointer"
                  >
                    Reset Positions
                  </button>
                  <button
                    onClick={() => setIsConfigModalOpen(false)}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-xs shadow-lg shadow-blue-600/30 transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
                </div>
              </div>
            </>
          )}

          {/* ADD / EDIT APP MODAL (Shows to the Left of the Dock, Movable, NO PAGE BLUR) */}
          {isModalOpen && (
            <>
              {/* Transparent click catcher to dismiss when clicking outside without blurring page */}
              <div 
                onClick={() => setIsModalOpen(false)}
                className="absolute inset-0 z-40 bg-transparent"
              />

              {/* Floating Movable Modal Card */}
              <div 
                id="simulator-modal-card"
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  ...(modalPos.left !== undefined 
                    ? { left: `${modalPos.left}px` } 
                    : { right: `${modalPos.right ?? 56}px` }),
                  top: `${modalPos.top ?? 70}px`,
                  width: '375px',
                  maxWidth: '92%'
                }}
                className="bg-slate-900 border border-slate-700/90 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-5 space-y-4 text-slate-200 z-50 animate-in fade-in duration-150 select-none"
              >
                {/* Draggable Modal Header */}
                <div 
                  onMouseDown={handleStartModalDrag}
                  className="flex items-center justify-between pb-2.5 border-b border-slate-800 cursor-move"
                  title="Drag header to move dialog"
                >
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
                      <Move className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="font-semibold text-sm text-white">
                      {editingApp ? `Edit ${editingApp.name}` : 'Add App to Sidebar'}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1">
                    {modalUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          window.open(modalUrl, '_blank', 'width=420,height=680');
                          showNotification('Opened in floating popup window');
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                        title="Pop out into separate window"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                      title="Close modal"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <form onSubmit={handleSaveModalApp} className="space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      App Name
                    </label>
                    <input
                      type="text"
                      value={modalName}
                      onChange={(e) => setModalName(e.target.value)}
                      placeholder="e.g. Google Keep, Messages, Calendar, Slack"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Web URL
                    </label>
                    <input
                      type="url"
                      required
                      value={modalUrl}
                      onChange={(e) => setModalUrl(e.target.value)}
                      placeholder="https://keep.google.com/"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  {/* MOBILE VS DESKTOP USER-AGENT SLIDER */}
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-200">Device Mode (User-Agent)</span>
                      <span className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded ${
                        modalIsMobile ? 'bg-emerald-500/20 text-emerald-300' : 'bg-blue-500/20 text-blue-300'
                      }`}>
                        {modalIsMobile ? '📱 Mobile UA' : '🖥️ Desktop UA'}
                      </span>
                    </div>

                    {/* Segmented Slider Track */}
                    <div className="grid grid-cols-2 p-1 bg-slate-900 rounded-xl border border-slate-800 gap-1">
                      <button
                        type="button"
                        onClick={() => setModalIsMobile(false)}
                        className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs transition font-medium ${
                          !modalIsMobile 
                            ? 'bg-blue-600 text-white shadow-md' 
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        <span>Desktop Layout</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setModalIsMobile(true)}
                        className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs transition font-medium ${
                          modalIsMobile 
                            ? 'bg-emerald-600 text-white shadow-md' 
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Mobile Layout</span>
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {modalIsMobile 
                        ? 'Sends a Mobile User-Agent and Sec-CH-UA-Mobile: ?1 so the website detects a phone and automatically loads its mobile layout.' 
                        : 'Sends standard Desktop User-Agent. The website serves its standard desktop client and layout.'}
                    </p>

                    {/* RED WARNING TEXT UNDERNEATH THE SLIDER */}
                    <div className="flex items-start gap-1.5 p-2 rounded-lg bg-red-950/40 border border-red-800/40 text-red-400 text-[11px] font-medium leading-tight">
                      <span className="text-red-400 font-bold shrink-0">⚠️</span>
                      <span>Changing this setting will reload open windows so the website switches between its Desktop and Mobile layouts.</span>
                    </div>
                  </div>

                  {(() => {
                    const trimmedModalUrl = modalUrl.trim();
                    const trimmedModalName = modalName.trim();
                    const isValidModalUrl = trimmedModalUrl.length > 0 && trimmedModalUrl !== 'https://' && trimmedModalUrl !== 'http://';

                    const isEditingApp = !!editingApp;
                    const isNameChanged = isEditingApp ? (trimmedModalName !== (editingApp.name || '').trim()) : false;
                    const isUrlChanged = isEditingApp ? (trimmedModalUrl !== (editingApp.url || '').trim()) : false;
                    const isModeChanged = isEditingApp ? (Boolean(modalIsMobile) !== Boolean(editingApp.isMobile)) : false;

                    const hasGenuineChanges = isEditingApp
                      ? (isNameChanged || isUrlChanged || isModeChanged)
                      : isValidModalUrl;

                    const canSaveAppModal = isValidModalUrl && hasGenuineChanges;

                    return (
                      <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setIsModalOpen(false)}
                          className="px-3 py-1.5 rounded-xl border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 transition"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!canSaveAppModal}
                          title={!canSaveAppModal ? (isEditingApp ? 'No changes made compared to saved settings' : 'Enter a destination URL to add app') : undefined}
                          className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition ${
                            canSaveAppModal
                              ? 'bg-blue-600 text-white hover:bg-blue-500 cursor-pointer shadow-lg shadow-blue-600/30'
                              : 'bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-60 shadow-none'
                          }`}
                        >
                          {editingApp ? 'Save App' : 'Add App'}
                        </button>
                      </div>
                    );
                  })()}
                </form>
              </div>
            </>
          )}

          {/* FLOATING COMPANION WINDOW WITH PER-APP BOUNDS & MOBILE/DESKTOP ADAPTATION */}
          {activeApp && (
            <section
              style={{
                right: `${currentBounds.right}px`,
                top: `${currentBounds.top}px`,
                width: `${currentBounds.width}px`,
                height: `${currentBounds.height}px`,
                maxHeight: `calc(100% - ${currentBounds.top + 12}px)`,
                transition: isDragging || isResizing ? 'none' : 'all 0.22s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
              className={`absolute flex flex-col border rounded-xl z-30 overflow-hidden shadow-[-16px_12px_40px_rgba(0,0,0,0.7)] ${
                theme === 'dark'
                  ? 'bg-slate-900/98 backdrop-blur-2xl border-slate-700/80 text-slate-100'
                  : 'bg-white/98 backdrop-blur-2xl border-slate-300 text-slate-900'
              }`}
            >
              {/* Window Refresh Overlay Animation */}
              {isWindowRefreshing && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex flex-col items-center justify-center space-y-2 animate-in fade-in duration-100">
                  <RotateCw className="w-6 h-6 text-blue-400 animate-spin" />
                  <span className="text-xs font-semibold text-slate-200">
                    Reloading with {activeApp.isMobile ? 'Mobile User-Agent' : 'Desktop User-Agent'}...
                  </span>
                </div>
              )}

              {/* Left Edge Resize Handle */}
              <div
                onMouseDown={(e) => handleStartResize(e, 'left')}
                className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-blue-500/40 transition z-50 group"
                title="Drag to resize window width"
              >
                <div className="w-1 h-8 rounded bg-slate-600/40 group-hover:bg-blue-400 absolute left-0.5 top-1/2 -translate-y-1/2 transition"></div>
              </div>

              {/* Bottom-Left Corner Resize Handle */}
              <div
                onMouseDown={(e) => handleStartResize(e, 'corner')}
                className="absolute left-0 bottom-0 w-4 h-4 cursor-nesw-resize hover:bg-blue-500/50 transition z-50 flex items-end justify-start p-0.5"
                title="Drag corner to resize"
              >
                <div className="w-2 h-2 border-b-2 border-l-2 border-blue-400"></div>
              </div>

              {/* Window Header Bar (Draggable) */}
              <header 
                onMouseDown={handleStartDrag}
                className={`p-3 border-b flex items-center justify-between cursor-move select-none ${
                  theme === 'dark' ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className="p-1 rounded bg-blue-500/10">
                    {renderAppIcon(activeApp)}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-xs tracking-tight">{activeApp.name}</span>
                      <span className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded font-medium ${
                        activeApp.isMobile ? 'bg-emerald-500/20 text-emerald-300' : 'bg-blue-500/20 text-blue-300'
                      }`}>
                        {activeApp.isMobile ? '📱 Mobile UA' : '🖥️ Desktop UA'}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Move className="w-2.5 h-2.5" /> Drag header to reposition
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {/* Edit app button */}
                  <button
                    onClick={() => openEditAppModal(activeApp)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                    title="Edit App & User-Agent"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  {/* Reset size button */}
                  <button
                    onClick={() => resetBoundsForApp(activeApp)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                    title="Reset size & location"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <a 
                    href={activeApp.url} 
                    target="_blank" 
                    rel="noreferrer"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                    title="Open in new tab"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button 
                    onClick={() => setActiveAppId(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                    title="Close companion window"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </header>

              {/* User-Agent HTTP Inspector Banner */}
              <div className={`px-3 py-1 flex items-center justify-between text-[10.5px] border-b select-none font-mono ${
                activeApp.isMobile 
                  ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300' 
                  : 'bg-blue-950/40 border-blue-800/40 text-blue-300'
              }`}>
                <div className="flex items-center gap-1.5 truncate">
                  <span className="font-semibold text-white">HTTP UA:</span>
                  <span className="truncate max-w-[260px]">
                    {activeApp.isMobile ? 'Android 14; Pixel 8 Mobile Safari' : 'Windows x64; Chrome Desktop'}
                  </span>
                </div>
                <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase bg-slate-900 border border-current">
                  {activeApp.isMobile ? 'Mobile Layout' : 'Desktop Layout'}
                </span>
              </div>

              {/* Mobile Phone Device Bezel Bar when app is in Mobile view */}
              {activeApp.isMobile && (
                <div className="bg-slate-950 px-4 py-1.5 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400 select-none">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-500" />
                    <span className="font-semibold text-slate-300">9:41</span>
                  </div>
                  <div className="w-12 h-2.5 bg-slate-800 rounded-full mx-auto"></div>
                  <div className="flex items-center gap-1.5">
                    <Wifi className="w-3 h-3 text-slate-400" />
                    <Battery className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                </div>
              )}

              {/* Companion Window Body */}
              <div className="flex-1 overflow-y-auto flex flex-col">
                {useLiveIframe ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                    <div className="w-10 h-10 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-semibold text-sm">Real Companion Windows bypass this!</h4>
                      <p className="text-xs text-slate-400 max-w-xs">
                        In the installed Chrome extension, clicking "{activeApp.name}" opens a real native browser window, completely bypassing all iframe 403 blocks.
                      </p>
                    </div>
                    <a
                      href={activeApp.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500 transition shadow"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open {activeApp.name} Directly
                    </a>
                  </div>
                ) : activeApp.id === 'keep' ? (
                  /* Interactive Google Keep Mock - Adapts to Mobile vs Desktop User-Agent Layout */
                  <div className="flex-1 flex flex-col">
                    {/* Website Header Bar */}
                    <div className="p-2.5 border-b border-slate-800/80 bg-slate-950/60 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 flex-1">
                        {activeApp.isMobile ? (
                          <Menu className="w-4 h-4 text-slate-400 cursor-pointer" />
                        ) : (
                          <span className="text-amber-400 font-semibold flex items-center gap-1">
                            <Pin className="w-3.5 h-3.5" /> Keep
                          </span>
                        )}
                        <div className="flex-1 max-w-xs bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 flex items-center gap-1.5 text-slate-400">
                          <Search className="w-3 h-3 text-slate-500" />
                          <span className="text-[11px] truncate">Search notes</span>
                        </div>
                      </div>
                      {!activeApp.isMobile && (
                        <div className="flex items-center gap-1 text-slate-400 text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800">Grid View</span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 p-3 space-y-3 overflow-y-auto">
                      {/* Note creation bar */}
                      {isCreatingNote ? (
                        <form onSubmit={handleAddNote} className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                          <input
                            type="text"
                            placeholder="Title"
                            value={newNoteTitle}
                            onChange={(e) => setNewNoteTitle(e.target.value)}
                            className="w-full bg-transparent text-xs font-semibold focus:outline-none placeholder-slate-500"
                            autoFocus
                          />
                          <textarea
                            placeholder="Take a note..."
                            value={newNoteContent}
                            onChange={(e) => setNewNoteContent(e.target.value)}
                            className="w-full bg-transparent text-xs focus:outline-none placeholder-slate-500 resize-none h-16"
                          />
                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setIsCreatingNote(false)}
                              className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-3 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-medium hover:bg-amber-500/30"
                            >
                              Save Note
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          onClick={() => setIsCreatingNote(true)}
                          className="w-full text-left px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 hover:border-slate-700 flex items-center justify-between"
                        >
                          <span>Take a note...</span>
                          <Plus className="w-3.5 h-3.5 text-amber-400" />
                        </button>
                      )}

                      {/* Notes Layout: Desktop uses multi-column grid, Mobile uses single vertical stream */}
                      <div className={activeApp.isMobile ? 'space-y-2' : 'grid grid-cols-2 gap-2'}>
                        {notes.map((note) => (
                          <div key={note.id} className={`p-3 rounded-xl border text-xs space-y-1 ${note.color}`}>
                            <div className="flex items-center justify-between font-semibold">
                              <span className="truncate">{note.title}</span>
                              <span className="text-[10px] opacity-60 shrink-0">{note.time}</span>
                            </div>
                            <p className="whitespace-pre-line opacity-90 text-[11px] leading-relaxed">{note.content}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Mobile Quick Action Footer Bar in Mobile View */}
                    {activeApp.isMobile && (
                      <div className="p-2 border-t border-slate-800 bg-slate-950/80 flex items-center justify-around text-slate-400 text-xs">
                        <button className="p-1 hover:text-amber-400 flex items-center gap-1 text-[11px]" title="New list">
                          <CheckSquare className="w-3.5 h-3.5" /> <span>List</span>
                        </button>
                        <button className="p-1 hover:text-amber-400 flex items-center gap-1 text-[11px]" title="Audio note">
                          <Mic className="w-3.5 h-3.5" /> <span>Voice</span>
                        </button>
                        <button className="p-1 hover:text-amber-400 flex items-center gap-1 text-[11px]" title="Photo note">
                          <ImageIcon className="w-3.5 h-3.5" /> <span>Photo</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : activeApp.id === 'messages' ? (
                  /* Interactive Google Messages Mock - Switches between Desktop Dual-Pane & Mobile Phone Single-Pane */
                  <div className="flex-1 flex flex-col overflow-hidden">
                    {/* DESKTOP VIEW: Dual-pane layout (Conversations List + Chat Thread) */}
                    {!activeApp.isMobile ? (
                      <div className="flex-1 flex overflow-hidden">
                        {/* Left conversations column */}
                        <div className="w-[140px] border-r border-slate-800 bg-slate-950/50 flex flex-col p-2 space-y-2 select-none">
                          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-1">Chats</span>
                          <button
                            onClick={() => setSelectedConversation('alex')}
                            className={`p-2 rounded-xl text-left text-xs transition ${
                              selectedConversation === 'alex' ? 'bg-blue-600/20 border border-blue-500/40 text-white' : 'hover:bg-slate-900 text-slate-400'
                            }`}
                          >
                            <div className="font-semibold text-slate-200">Alex</div>
                            <div className="text-[10px] truncate text-slate-400">Desktop UA sent...</div>
                          </button>
                          <button
                            onClick={() => setSelectedConversation('sarah')}
                            className={`p-2 rounded-xl text-left text-xs transition ${
                              selectedConversation === 'sarah' ? 'bg-blue-600/20 border border-blue-500/40 text-white' : 'hover:bg-slate-900 text-slate-400'
                            }`}
                          >
                            <div className="font-semibold text-slate-200">Sarah</div>
                            <div className="text-[10px] truncate text-slate-400">Meeting at 3?</div>
                          </button>
                          <button
                            onClick={() => setSelectedConversation('team')}
                            className={`p-2 rounded-xl text-left text-xs transition ${
                              selectedConversation === 'team' ? 'bg-blue-600/20 border border-blue-500/40 text-white' : 'hover:bg-slate-900 text-slate-400'
                            }`}
                          >
                            <div className="font-semibold text-slate-200">Dev Team</div>
                            <div className="text-[10px] truncate text-slate-400">Build passed!</div>
                          </button>
                        </div>

                        {/* Right conversation column */}
                        <div className="flex-1 flex flex-col overflow-hidden">
                          <div className="p-2 border-b border-slate-800 flex items-center justify-between text-xs bg-slate-950/30">
                            <span className="font-semibold text-slate-200">Alex (Google Messages Web)</span>
                            <span className="text-[10px] text-blue-400 font-mono">Desktop Client</span>
                          </div>

                          <div className="flex-1 p-3 space-y-2.5 overflow-y-auto">
                            {messages.map((msg) => (
                              <div
                                key={msg.id}
                                className={`flex flex-col max-w-[85%] ${msg.isMe ? 'ml-auto items-end' : 'mr-auto items-start'}`}
                              >
                                <div
                                  className={`p-2.5 rounded-2xl text-xs ${
                                    msg.isMe 
                                      ? 'bg-blue-600 text-white rounded-br-none' 
                                      : 'bg-slate-800 text-slate-200 rounded-bl-none'
                                  }`}
                                >
                                  {msg.text}
                                </div>
                                <span className="text-[9.5px] text-slate-500 px-1 mt-0.5">{msg.time}</span>
                              </div>
                            ))}
                          </div>

                          <form onSubmit={handleSendMessage} className="p-2 border-t border-slate-800 bg-slate-950/60 flex items-center gap-2">
                            <input
                              type="text"
                              value={chatInput}
                              onChange={(e) => setChatInput(e.target.value)}
                              placeholder="Type a message (Desktop keyboard)..."
                              className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                            />
                            <button
                              type="submit"
                              className="p-1.5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 transition"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        </div>
                      </div>
                    ) : (
                      /* MOBILE VIEW: Single-pane mobile phone interface */
                      <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Mobile chat top bar */}
                        <div className="p-2 border-b border-slate-800 bg-slate-950 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                            <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-xs">
                              A
                            </div>
                            <div>
                              <div className="font-semibold text-slate-200 leading-tight">Alex</div>
                              <div className="text-[9.5px] text-emerald-400">Mobile RCS Active</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-slate-400">
                            <Phone className="w-3.5 h-3.5 cursor-pointer hover:text-white" />
                            <Video className="w-3.5 h-3.5 cursor-pointer hover:text-white" />
                          </div>
                        </div>

                        {/* Mobile messages stream */}
                        <div className="flex-1 p-3 space-y-2.5 overflow-y-auto">
                          {messages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`flex flex-col max-w-[85%] ${msg.isMe ? 'ml-auto items-end' : 'mr-auto items-start'}`}
                            >
                              <div
                                className={`p-2.5 rounded-2xl text-xs ${
                                  msg.isMe 
                                    ? 'bg-blue-600 text-white rounded-br-none' 
                                    : 'bg-slate-800 text-slate-200 rounded-bl-none'
                                }`}
                              >
                                {msg.text}
                              </div>
                              <span className="text-[9.5px] text-slate-500 px-1 mt-0.5">{msg.time}</span>
                            </div>
                          ))}
                        </div>

                        {/* Mobile touch message bar */}
                        <form onSubmit={handleSendMessage} className="p-2 border-t border-slate-800 bg-slate-950 flex items-center gap-2">
                          <input
                            type="text"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            placeholder="Text (Mobile RCS)..."
                            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                          />
                          <button
                            type="submit"
                            className="p-1.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 transition"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Custom URL App Preview - Explaining User-Agent layout dispatch */
                  <div className="flex-1 flex flex-col p-4 text-center items-center justify-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-lg uppercase">
                      {activeApp.name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-white">{activeApp.name}</h4>
                      <p className="text-xs text-slate-400 font-mono mt-0.5 max-w-xs truncate">{activeApp.url}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 max-w-xs text-left space-y-1.5 font-mono text-[11px]">
                      <div className="flex justify-between text-slate-400">
                        <span>Device Mode:</span>
                        <span className={activeApp.isMobile ? 'text-emerald-300 font-semibold' : 'text-blue-300 font-semibold'}>
                          {activeApp.isMobile ? 'Mobile Phone' : 'Desktop Browser'}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Sec-CH-UA-Mobile:</span>
                        <span className="text-slate-200">{activeApp.isMobile ? '?1' : '?0'}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 pt-1 leading-normal">
                        {activeApp.isMobile 
                          ? 'Server receives Mobile User-Agent and serves its mobile phone layout.'
                          : 'Server receives standard desktop User-Agent and serves its desktop layout.'}
                      </div>
                    </div>
                    <a
                      href={activeApp.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500 transition shadow"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Launch URL in New Window
                    </a>
                  </div>
                )}
              </div>

              {/* Mobile Phone Home Indicator Bar */}
              {activeApp.isMobile && (
                <div className="py-2 flex justify-center bg-slate-950/90 border-t border-slate-900 select-none">
                  <div className="w-28 h-1 rounded-full bg-slate-600/70"></div>
                </div>
              )}
            </section>
          )}

        </div>
      </div>
    </div>
  );
};
