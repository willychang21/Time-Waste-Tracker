/**
 * Storage Service V3 - Encapsulate Chrome Storage API operations
 * Provides CRUD for domain list, category management, and time records
 * Supports migration from V1 to V2 to V3
 * V3 adds hourly time tracking
 */

// ============ Constants Definition ============

/**
 * Current Storage Version
 */
const STORAGE_VERSION = 3;

/**
 * Default Categories Definition
 * @type {Category[]}
 */
const DEFAULT_CATEGORIES = [
  { id: 'waste', name: 'Waste Time', color: '#e74c3c', isDefault: true },
  { id: 'focus', name: 'Focus Time', color: '#27ae60', isDefault: true },
  { id: 'uncategorized', name: 'Uncategorized', color: '#95a5a6', isDefault: true }
];

// ============ Version & Migration ============

/**
 * Get current storage version
 * @returns {Promise<number>}
 */
async function getStorageVersion() {
  const result = await chrome.storage.local.get('version');
  return result.version || 1; // Default to V1
}

/**
 * Set storage version
 * @param {number} version
 * @returns {Promise<void>}
 */
async function setStorageVersion(version) {
  await chrome.storage.local.set({ version });
}

/**
 * Check and execute data migration (if needed)
 * @returns {Promise<boolean>} Whether migration was executed
 */
async function migrateIfNeeded() {
  const currentVersion = await getStorageVersion();
  
  if (currentVersion >= STORAGE_VERSION) {
    return false; // No migration needed
  }
  
  // V1 -> V2 Migration
  if (currentVersion === 1) {
    await migrateV1ToV2();
  }
  
  // V2 -> V3 Migration
  const versionAfterV1 = await getStorageVersion();
  if (versionAfterV1 === 2) {
    await migrateV2ToV3();
  }
  
  return true;
}

/**
 * Execute V2 to V3 Data Migration
 * - Convert timeRecords from { domain: number } to { domain: { total: number, hourly: {} } }
 * - Set hourly to empty object for historical data
 * @returns {Promise<boolean>} Whether migration successful
 */
async function migrateV2ToV3() {
  try {
    const result = await chrome.storage.local.get(['timeRecords', 'version']);
    const records = result.timeRecords || {};
    const version = result.version || 2;
    
    if (version >= 3) return false;
    
    const v3Records = {};
    for (const [dateKey, dayRecord] of Object.entries(records)) {
      v3Records[dateKey] = {};
      for (const [domain, value] of Object.entries(dayRecord)) {
        // Handle V2 format (number) or already V3 format (object)
        if (typeof value === 'number') {
          v3Records[dateKey][domain] = {
            total: value,
            hourly: {} // No hourly info for historical data
          };
        } else if (typeof value === 'object' && value !== null) {
          // Already V3 format, keep as is
          v3Records[dateKey][domain] = value;
        }
      }
    }
    
    await chrome.storage.local.set({ 
      timeRecords: v3Records, 
      version: 3 
    });
    return true;
  } catch (error) {
    console.error('V2 -> V3 Migration failed:', error);
    return false;
  }
}

/**
 * Execute V1 to V2 Data Migration
 * - Migrate existing wasteDomains to domainCategories
 * - Assign all existing domains to "Waste Time" category
 * - Initialize categories
 * - Keep timeRecords format unchanged
 * @returns {Promise<void>}
 */
async function migrateV1ToV2() {
  // Get V1 Data
  const result = await chrome.storage.local.get(['wasteDomains', 'timeRecords', 'categories', 'domainCategories']);
  
  // Prepare V2 Data (Set version to 2, not STORAGE_VERSION)
  const v2Data = {
    version: 2,
    categories: result.categories || [...DEFAULT_CATEGORIES],
    domainCategories: result.domainCategories || {},
    timeRecords: result.timeRecords || {}
  };
  
  // Migrate wasteDomains to domainCategories (Assign to "Waste Time")
  if (result.wasteDomains && Array.isArray(result.wasteDomains)) {
    for (const domain of result.wasteDomains) {
      // Only migrate if not yet assigned
      if (!v2Data.domainCategories[domain]) {
        v2Data.domainCategories[domain] = 'waste';
      }
    }
  }
  
  // Ensure default categories exist
  if (!v2Data.categories || v2Data.categories.length === 0) {
    v2Data.categories = [...DEFAULT_CATEGORIES];
  }
  
  // Save V2 Data
  await chrome.storage.local.set(v2Data);
}

// ============ Category Operations ============

/**
 * Get all categories
 * @returns {Promise<Category[]>}
 */
async function getCategories() {
  const result = await chrome.storage.local.get('categories');
  if (!result.categories || result.categories.length === 0) {
    // Initialize default categories
    await chrome.storage.local.set({ categories: DEFAULT_CATEGORIES });
    return [...DEFAULT_CATEGORIES];
  }
  return result.categories;
}

/**
 * Set category list
 * @param {Category[]} categories
 * @returns {Promise<void>}
 */
async function setCategories(categories) {
  await chrome.storage.local.set({ categories });
}

// ============ Domain-Category Mapping Operations ============

/**
 * Get all domain-category mappings
 * @returns {Promise<Object>} { domain: categoryId }
 */
async function getDomainCategories() {
  const result = await chrome.storage.local.get('domainCategories');
  return result.domainCategories || {};
}

/**
 * Set domain-category mappings
 * @param {Object} mapping - { domain: categoryId }
 * @returns {Promise<void>}
 */
async function setDomainCategories(mapping) {
  await chrome.storage.local.set({ domainCategories: mapping });
}

// ============ Domain List Operations (Backwards Compatibility) ============

/**
 * Get waste domains list
 * @returns {Promise<string[]>}
 */
async function getWasteDomains() {
  const result = await chrome.storage.local.get('wasteDomains');
  return result.wasteDomains || [];
}

/**
 * Set entire domain list
 * @param {string[]} domains
 * @returns {Promise<void>}
 */
async function setWasteDomains(domains) {
  await chrome.storage.local.set({ wasteDomains: domains });
}

/**
 * Add domain to list
 * @param {string} domain
 * @returns {Promise<boolean>} Whether success
 */
async function addWasteDomain(domain) {
  const domains = await getWasteDomains();
  if (domains.includes(domain)) {
    return false;
  }
  domains.push(domain);
  await setWasteDomains(domains);
  return true;
}

/**
 * Remove domain from list
 * @param {string} domain
 * @returns {Promise<void>}
 */
async function removeWasteDomain(domain) {
  const domains = await getWasteDomains();
  const filtered = domains.filter(d => d !== domain);
  await setWasteDomains(filtered);
}

// ============ Domain Validation ============

/**
 * Validate domain format
 * @param {string} domain
 * @returns {boolean}
 */
function validateDomain(domain) {
  if (!domain || typeof domain !== 'string') {
    return false;
  }
  const trimmed = domain.trim();
  if (trimmed.length === 0) {
    return false;
  }
  // Basic domain regex: allow letters, numbers, hyphens and dots
  const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  return domainRegex.test(trimmed);
}

/**
 * Check if domain is duplicate
 * @param {string} domain
 * @param {string[]} list
 * @returns {boolean}
 */
function isDuplicate(domain, list) {
  return list.includes(domain.trim());
}

// ============ Time Record Operations ============

/**
 * Get time record value (Supports V2 and V3 formats)
 * V2 format: number (total seconds)
 * V3 format: { total: number, hourly: { "HH": number } }
 * @param {number|Object} value - V2 or V3 format time value
 * @returns {number} Total seconds
 */
function getTimeRecordValue(value) {
  if (typeof value === 'number') {
    // V2 format
    return value;
  } else if (typeof value === 'object' && value !== null && typeof value.total === 'number') {
    // V3 format
    return value.total;
  }
  return 0;
}

/**
 * Get all time records
 * @returns {Promise<Object>}
 */
async function getTimeRecords() {
  const result = await chrome.storage.local.get('timeRecords');
  return result.timeRecords || {};
}

/**
 * Normalize Domain (remove www. prefix, lowercase)
 * @param {string} domain - Domain string
 * @returns {string} Normalized domain
 */
function normalizeDomainKey(domain) {
  if (!domain || typeof domain !== 'string') {
    return '';
  }
  let normalized = domain.trim().toLowerCase();
  if (normalized.startsWith('www.')) {
    normalized = normalized.substring(4);
  }
  return normalized;
}

/**
 * Check if special domain (should not show or track)
 * @param {string} domain - Domain string
 * @returns {boolean}
 */
function isSpecialDomain(domain) {
  if (!domain) return true;
  
  const specialPatterns = [
    'chrome.google.com',
    'chromewebstore.google.com',
    'newtab',
    'extensions',
    'localhost',
    '127.0.0.1',
    'chrome-extension'
  ];
  
  // Check if extension ID format (32 lowercase letters)
  if (/^[a-z]{32}$/.test(domain)) {
    return true;
  }
  
  return specialPatterns.some(pattern => domain.includes(pattern));
}

/**
 * Aggregate time for same normalized domain (and filter special domains)
 * Supports V2 and V3 formats
 * @param {Object} record - Raw record { domain: seconds } or { domain: { total, hourly } }
 * @returns {Object} Aggregated record { normalizedDomain: seconds }
 */
function aggregateDomainRecord(record) {
  if (!record || typeof record !== 'object') {
    return {};
  }
  const aggregated = {};
  for (const domain of Object.keys(record)) {
    const normalized = normalizeDomainKey(domain);
    // Filter special domains
    if (isSpecialDomain(normalized)) continue;
    if (!aggregated[normalized]) {
      aggregated[normalized] = 0;
    }
    // Support V2 (number) and V3 ({ total, hourly }) formats
    aggregated[normalized] += getTimeRecordValue(record[domain]);
  }
  return aggregated;
}

/**
 * Get Today's Record (Auto aggregate same domain)
 * @returns {Promise<Object>}
 */
async function getTodayRecord() {
  const records = await getTimeRecords();
  const todayKey = getDateKey(new Date());
  const rawRecord = records[todayKey] || {};
  // Aggregate same domains (e.g., www.youtube.com and youtube.com)
  return aggregateDomainRecord(rawRecord);
}

/**
 * Get Week Records (Last 7 days, auto aggregate same domain)
 * @returns {Promise<Object[]>}
 */
async function getWeekRecords() {
  const records = await getTimeRecords();
  const weekRecords = [];
  const today = new Date();
  
  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const dateKey = getDateKey(date);
    const rawRecord = records[dateKey] || {};
    weekRecords.push({
      date: dateKey,
      record: aggregateDomainRecord(rawRecord)
    });
  }
  
  return weekRecords;
}

/**
 * Add time to specified domain
 * Supports V3 format { total, hourly }
 * @param {string} domain
 * @param {number} seconds
 * @returns {Promise<void>}
 */
async function addTime(domain, seconds) {
  const records = await getTimeRecords();
  const now = new Date();
  const todayKey = getDateKey(now);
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

// ============ Stats Calculation ============

/**
 * Calculate total time for a day
 * Supports V2 and V3 formats
 * @param {Object} record - Daily record { domain: seconds } or { domain: { total, hourly } }
 * @returns {number} Total seconds
 */
function calculateTodayTotal(record) {
  if (!record || typeof record !== 'object') {
    return 0;
  }
  return Object.values(record).reduce((sum, value) => sum + getTimeRecordValue(value), 0);
}

/**
 * Calculate week average time
 * @param {Object[]} records - Week records array
 * @returns {number} Average seconds
 */
function calculateWeekAverage(records) {
  if (!records || records.length === 0) {
    return 0;
  }
  
  let totalSeconds = 0;
  let daysWithData = 0;
  
  for (const dayData of records) {
    const dayTotal = calculateTodayTotal(dayData.record);
    if (dayTotal > 0) {
      totalSeconds += dayTotal;
      daysWithData++;
    }
  }
  
  return daysWithData > 0 ? Math.round(totalSeconds / daysWithData) : 0;
}

/**
 * Format time display
 * @param {number} seconds
 * @returns {string} Formatted string (e.g. "2h 30m 15s")
 */
function formatTime(seconds) {
  if (seconds < 0) seconds = 0;
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  }
  return `${secs}s`;
}

/**
 * Get date key (YYYY-MM-DD format)
 * @param {Date} date
 * @returns {string}
 */
function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ============ Reset Functions ============

/**
 * Reset Today's Record
 * @returns {Promise<void>}
 */
async function resetToday() {
  const records = await getTimeRecords();
  const todayKey = getDateKey(new Date());
  delete records[todayKey];
  await chrome.storage.local.set({ timeRecords: records });
}

/**
 * Reset Week's Record
 * @returns {Promise<void>}
 */
async function resetWeek() {
  const records = await getTimeRecords();
  const today = new Date();
  
  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const dateKey = getDateKey(date);
    delete records[dateKey];
  }
  
  await chrome.storage.local.set({ timeRecords: records });
}

// Export for other modules (use importScripts or direct reference in Chrome Extension)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    // V3 Added
    migrateV2ToV3,
    getTimeRecordValue,
    // V2 Added
    STORAGE_VERSION,
    DEFAULT_CATEGORIES,
    getStorageVersion,
    setStorageVersion,
    migrateIfNeeded,
    migrateV1ToV2,
    getCategories,
    setCategories,
    getDomainCategories,
    setDomainCategories,
    // Domain Normalization & Filtering
    normalizeDomainKey,
    aggregateDomainRecord,
    isSpecialDomain,
    // V1 Backwards Compatibility
    getWasteDomains,
    setWasteDomains,
    addWasteDomain,
    removeWasteDomain,
    validateDomain,
    isDuplicate,
    getTimeRecords,
    getTodayRecord,
    getWeekRecords,
    addTime,
    calculateTodayTotal,
    calculateWeekAverage,
    formatTime,
    getDateKey,
    resetToday,
    resetWeek
  };
}
