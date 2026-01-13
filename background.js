/**
 * Service Worker - Background Tracking Logic
 * Listens to tab and window events, tracks usage time for all categorized domains
 * Feature: time-waste-tracker-v2
 */

// ============ Domain Utilities (Integrated from domainUtils.js) ============

/**
 * Extract domain from URL or domain string
 * Supports full URL (https://www.youtube.com/watch?v=xxx) and bare domain (youtube.com)
 * @param {string} input - URL or domain string
 * @returns {string|null} Normalized domain, null if invalid
 */
function extractDomain(input) {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return null;
  }
  
  // Exclude special URL schemes
  const specialSchemes = [
    'chrome://',
    'chrome-extension://',
    'about:',
    'file://',
    'edge://',
    'brave://',
    'opera://',
    'vivaldi://',
    'moz-extension://',
    'safari-extension://'
  ];
  
  if (specialSchemes.some(scheme => trimmed.toLowerCase().startsWith(scheme))) {
    return null;
  }

  let hostname;

  try {
    // Try parsing as full URL
    if (trimmed.includes('://')) {
      const url = new URL(trimmed);
      hostname = url.hostname;
    } else if (trimmed.startsWith('//')) {
      // Handle protocol-relative URL
      const url = new URL('https:' + trimmed);
      hostname = url.hostname;
    } else {
      // 嘗試加上 protocol 後解析
      const withProtocol = 'https://' + trimmed;
      try {
        const url = new URL(withProtocol);
        hostname = url.hostname;
      } catch {
        // If failed, use input as hostname directly
        hostname = trimmed.split('/')[0].split('?')[0].split('#')[0];
      }
    }
  } catch {
    // URL parse failed, try direct handling
    hostname = trimmed.split('/')[0].split('?')[0].split('#')[0];
  }

  if (!hostname) {
    return null;
  }

  // Normalize Domain
  return normalizeDomain(hostname);
}

/**
 * Normalize Domain (remove www. prefix, lowercase)
 * @param {string} domain - Domain string
 * @returns {string} Normalized domain
 */
function normalizeDomain(domain) {
  if (!domain || typeof domain !== 'string') {
    return '';
  }

  let normalized = domain.trim().toLowerCase();

  // Remove www. prefix
  if (normalized.startsWith('www.')) {
    normalized = normalized.substring(4);
  }

  return normalized;
}

// ============ Tracker State ============

let trackerState = {
  isTracking: false,
  currentDomain: null,
  lastTickTime: Date.now()
};

// Timer ID
let tickIntervalId = null;

// ============ Domain Tracking Check ============

/**
 * Check if domain is tracked (belongs to any category)
 * Replaces old isDomainInWasteList, supports all categories
 * @param {string} domain - Domain string
 * @returns {Promise<boolean>} Whether domain is tracked
 */
async function isDomainTracked(domain) {
  if (!domain) return false;
  
  // Normalize input domain
  const normalizedInput = normalizeDomain(domain);
  if (!normalizedInput) return false;
  
  // Get all categorized domains from domainCategories
  const result = await chrome.storage.local.get('domainCategories');
  const domainCategories = result.domainCategories || {};
  
  // Check if domain is in categorized list (Exact match normalized domain)
  for (const trackedDomain of Object.keys(domainCategories)) {
    const normalizedTracked = normalizeDomain(trackedDomain);
    if (normalizedInput === normalizedTracked) {
      return true;
    }
  }
  
  // Subdomain match
  for (const trackedDomain of Object.keys(domainCategories)) {
    const normalizedTracked = normalizeDomain(trackedDomain);
    if (normalizedInput.endsWith('.' + normalizedTracked)) {
      return true;
    }
  }
  
  // Backwards compatibility: also check old wasteDomains list
  const wasteResult = await chrome.storage.local.get('wasteDomains');
  const wasteDomains = wasteResult.wasteDomains || [];
  
  for (const wasteDomain of wasteDomains) {
    const normalizedWaste = normalizeDomain(wasteDomain);
    if (normalizedInput === normalizedWaste ||
        normalizedInput.endsWith('.' + normalizedWaste)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Get normalized version of tracked domain (for storage)
 * Ensures different formats of same domain store to same key
 * @param {string} domain - Domain string
 * @returns {Promise<string|null>} Normalized domain or null
 */
async function getTrackedDomainKey(domain) {
  if (!domain) return null;
  
  const normalizedInput = normalizeDomain(domain);
  if (!normalizedInput) return null;
  
  // Get all categorized domains from domainCategories
  const result = await chrome.storage.local.get('domainCategories');
  const domainCategories = result.domainCategories || {};
  
  // Find matched tracked domain (Priority: Exact match normalized)
  for (const trackedDomain of Object.keys(domainCategories)) {
    const normalizedTracked = normalizeDomain(trackedDomain);
    if (normalizedInput === normalizedTracked) {
      // Return normalized version for consistency
      return normalizedTracked;
    }
  }
  
  // Subdomain match
  for (const trackedDomain of Object.keys(domainCategories)) {
    const normalizedTracked = normalizeDomain(trackedDomain);
    if (normalizedInput.endsWith('.' + normalizedTracked)) {
      return normalizedTracked;
    }
  }
  
  // Backwards compatibility: check old wasteDomains list
  const wasteResult = await chrome.storage.local.get('wasteDomains');
  const wasteDomains = wasteResult.wasteDomains || [];
  
  for (const wasteDomain of wasteDomains) {
    const normalizedWaste = normalizeDomain(wasteDomain);
    if (normalizedInput === normalizedWaste ||
        normalizedInput.endsWith('.' + normalizedWaste)) {
      return normalizedWaste;
    }
  }
  
  // If no match found, return normalized input
  return normalizedInput;
}

// ============ Tracking Control ============

/**
 * Start tracking specified domain
 * @param {string} domain - Normalized domain
 */
function startTracking(domain) {
  trackerState.isTracking = true;
  trackerState.currentDomain = domain;
  trackerState.lastTickTime = Date.now();
  
  if (!tickIntervalId) {
    tickIntervalId = setInterval(tick, 1000);
  }
}

/**
 * Stop tracking
 */
function stopTracking() {
  console.log('[TimeTracker] Stop Tracking');
  trackerState.isTracking = false;
  trackerState.currentDomain = null;
}

/**
 * Tick function executed every second
 */
async function tick() {
  if (!trackerState.isTracking || !trackerState.currentDomain) {
    return;
  }
  
  const now = Date.now();
  const elapsed = Math.floor((now - trackerState.lastTickTime) / 1000);
  trackerState.lastTickTime = now;
  
  if (elapsed > 0) {
    await addTimeToStorage(trackerState.currentDomain, elapsed);
    await updateBadgeFromStorage();
  }
}

/**
 * Add time to Storage (V3 format, supports hourly tracking)
 * @param {string} domain
 * @param {number} seconds
 */
async function addTimeToStorage(domain, seconds) {
  const result = await chrome.storage.local.get('timeRecords');
  const records = result.timeRecords || {};
  const now = new Date();
  const todayKey = getDateKeyLocal(now);
  const hourKey = String(now.getHours()).padStart(2, '0');
  
  if (!records[todayKey]) {
    records[todayKey] = {};
  }
  
  if (!records[todayKey][domain]) {
    records[todayKey][domain] = { total: 0, hourly: {} };
  }
  
  // Compatible V2 format: if number, convert to V3 format
  if (typeof records[todayKey][domain] === 'number') {
    records[todayKey][domain] = {
      total: records[todayKey][domain],
      hourly: {}
    };
  }
  
  // Update total time
  records[todayKey][domain].total += seconds;
  
  // Update hourly time
  if (!records[todayKey][domain].hourly) {
    records[todayKey][domain].hourly = {};
  }
  records[todayKey][domain].hourly[hourKey] = 
    (records[todayKey][domain].hourly[hourKey] || 0) + seconds;
  
  await chrome.storage.local.set({ timeRecords: records });
}

/**
 * Get date key
 * @param {Date} date
 * @returns {string}
 */
function getDateKeyLocal(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ============ Badge Update ============

/**
 * Get time record value (Supports V2 and V3 formats)
 * @param {number|Object} value - V2 or V3 format time value
 * @returns {number} Total seconds
 */
function getTimeRecordValueLocal(value) {
  if (typeof value === 'number') {
    return value;
  } else if (typeof value === 'object' && value !== null && typeof value.total === 'number') {
    return value.total;
  }
  return 0;
}

/**
 * Read from Storage and update Badge
 */
async function updateBadgeFromStorage() {
  const result = await chrome.storage.local.get('timeRecords');
  const records = result.timeRecords || {};
  const todayKey = getDateKeyLocal(new Date());
  const todayRecord = records[todayKey] || {};
  
  // Support V2 and V3 formats
  const totalSeconds = Object.values(todayRecord).reduce((sum, value) => sum + getTimeRecordValueLocal(value), 0);
  updateBadge(totalSeconds);
}

/**
 * Update extension icon Badge
 * @param {number} totalSeconds
 */
function updateBadge(totalSeconds) {
  let badgeText = '';
  
  if (totalSeconds >= 3600) {
    badgeText = Math.floor(totalSeconds / 3600) + 'h';
  } else if (totalSeconds >= 60) {
    badgeText = Math.floor(totalSeconds / 60) + 'm';
  } else if (totalSeconds > 0) {
    badgeText = '<1m';
  }
  
  chrome.action.setBadgeText({ text: badgeText });
  chrome.action.setBadgeBackgroundColor({ color: '#e74c3c' });
}

// ============ Tab Event Handling ============

/**
 * Handle Tab Change
 * @param {number} tabId
 */
async function handleTabChange(tabId) {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (!tab.url) {
      stopTracking();
      return;
    }
    
    // Exclude special URL schemes (chrome://, chrome-extension://, about:, file:// etc)
    if (isSpecialUrl(tab.url)) {
      console.log('[TimeTracker] Skip special URL:', tab.url);
      stopTracking();
      return;
    }
    
    // Use new extractDomain function (Integrated from domainUtils.js)
    const domain = extractDomain(tab.url);
    
    // Exclude special pages
    if (!domain || isSpecialDomain(domain)) {
      console.log('[TimeTracker] Skip special domain:', domain);
      stopTracking();
      return;
    }
    
    console.log('[TimeTracker] Start tracking:', domain);
    // Track time for all domains (not just categorized ones)
    startTracking(domain);
  } catch (error) {
    // Tab might be closed
    stopTracking();
  }
}

/**
 * Check if special URL (Should not track)
 * @param {string} url
 * @returns {boolean}
 */
function isSpecialUrl(url) {
  if (!url) return true;
  
  const lowerUrl = url.toLowerCase();
  
  const specialSchemes = [
    'chrome://',
    'chrome-extension://',
    'about:',
    'file://',
    'edge://',
    'brave://',
    'opera://',
    'vivaldi://',
    'moz-extension://',
    'safari-extension://'
  ];
  
  return specialSchemes.some(scheme => lowerUrl.startsWith(scheme));
}

/**
 * Check if special domain (Should not track)
 * @param {string} domain
 * @returns {boolean}
 */
function isSpecialDomain(domain) {
  if (!domain) return true;
  
  // Exclude browser internal pages and local files
  const specialPatterns = [
    'chrome.google.com',
    'chromewebstore.google.com',
    'newtab',
    'extensions',
    'localhost',
    '127.0.0.1',
    'chrome-extension'
  ];
  
  return specialPatterns.some(pattern => domain.includes(pattern));
}

// Listen for Tab Activation events
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  await handleTabChange(activeInfo.tabId);
});

// Listen for Tab URL Update events
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, _tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    // Only handle current active tab
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTab && activeTab.id === tabId) {
      await handleTabChange(tabId);
    }
  }
});

// ============ Window Event Handling ============

/**
 * Handle Window Focus Change
 * @param {number} windowId
 */
async function handleWindowFocus(windowId) {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    // Browser lost focus
    stopTracking();
  } else {
    // Browser gained focus, check current tab
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, windowId: windowId });
      if (activeTab) {
        await handleTabChange(activeTab.id);
      }
    } catch (error) {
      stopTracking();
    }
  }
}

// Listen for Window Focus Change
chrome.windows.onFocusChanged.addListener(handleWindowFocus);

// ============ Initialization ============

/**
 * Execute data migration (if needed)
 * Migrate V1 data to V2 format, V2 to V3 format
 */
async function migrateIfNeeded() {
  const result = await chrome.storage.local.get('version');
  const currentVersion = result.version || 1;
  
  if (currentVersion >= 3) {
    return false; // No migration needed
  }
  
  // V1 -> V2 Migration
  if (currentVersion === 1) {
    const data = await chrome.storage.local.get(['wasteDomains', 'timeRecords', 'categories', 'domainCategories']);
    
    const DEFAULT_CATEGORIES = [
      { id: 'waste', name: 'Waste Time', color: '#e74c3c', isDefault: true },
      { id: 'focus', name: 'Focus Time', color: '#27ae60', isDefault: true },
      { id: 'uncategorized', name: 'Uncategorized', color: '#95a5a6', isDefault: true }
    ];
    
    const v2Data = {
      version: 2,
      categories: data.categories || [...DEFAULT_CATEGORIES],
      domainCategories: data.domainCategories || {},
      timeRecords: data.timeRecords || {}
    };
    
    // Migrate wasteDomains to domainCategories
    if (data.wasteDomains && Array.isArray(data.wasteDomains)) {
      for (const domain of data.wasteDomains) {
        if (!v2Data.domainCategories[domain]) {
          v2Data.domainCategories[domain] = 'waste';
        }
      }
    }
    
    // Ensure default categories exist
    if (!v2Data.categories || v2Data.categories.length === 0) {
      v2Data.categories = [...DEFAULT_CATEGORIES];
    }
    
    await chrome.storage.local.set(v2Data);
  }
  
  // V2 -> V3 Migration
  const versionAfterV1 = (await chrome.storage.local.get('version')).version || 2;
  if (versionAfterV1 === 2) {
    const data = await chrome.storage.local.get('timeRecords');
    const records = data.timeRecords || {};
    
    const v3Records = {};
    for (const [dateKey, dayRecord] of Object.entries(records)) {
      v3Records[dateKey] = {};
      for (const [domain, value] of Object.entries(dayRecord)) {
        if (typeof value === 'number') {
          v3Records[dateKey][domain] = {
            total: value,
            hourly: {} // No hourly info for historical data
          };
        } else if (typeof value === 'object' && value !== null) {
          v3Records[dateKey][domain] = value;
        }
      }
    }
    
    await chrome.storage.local.set({ 
      timeRecords: v3Records, 
      version: 3 
    });
  }
  
  return true;
}

// Initialize on startup
chrome.runtime.onStartup.addListener(async () => {
  await migrateIfNeeded();
  await updateBadgeFromStorage();
});

// Initialize on installation
chrome.runtime.onInstalled.addListener(async () => {
  await migrateIfNeeded();
  await updateBadgeFromStorage();
});
