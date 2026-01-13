importScripts('domainUtils.js', 'storage.js');

/**
 * Service Worker - Background Tracking Logic
 * Listens to tab and window events, tracks usage time for all categorized domains
 * Feature: time-waste-tracker-v2
 */

// ============ Tracker State ============

let trackerState = {
  isTracking: false,
  currentDomain: null,
  lastTickTime: Date.now()
};

// Timer ID
let tickIntervalId = null;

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
    // Use addTime from storage.js (now supports V3 format)
    await addTime(trackerState.currentDomain, elapsed);
    await updateBadgeFromStorage();
  }
}

/**
 * Read from Storage and update Badge
 */
async function updateBadgeFromStorage() {
  // Use functions from storage.js
  const todayRecord = await getTodayRecord();
  const totalSeconds = calculateTodayTotal(todayRecord);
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
    
    // Check if special URL (Should not track)
    if (isSpecialUrl(tab.url)) {
      stopTracking();
      return;
    }
    
    // Use extractDomain from domainUtils.js
    const domain = extractDomain(tab.url);
    
    // Check if special domain (using storage.js function)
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

// Initialize on startup
chrome.runtime.onStartup.addListener(async () => {
  await migrateIfNeeded(); // from storage.js
  await updateBadgeFromStorage();
});

// Initialize on installation
chrome.runtime.onInstalled.addListener(async () => {
  await migrateIfNeeded(); // from storage.js
  await updateBadgeFromStorage();
});
