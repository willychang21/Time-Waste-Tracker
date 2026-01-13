/**
 * Integration Tests for Time Waste Tracker V2
 * Tests complete tracking flow, UI interaction flow, data persistence,
 * domain detection to categorization, Dashboard data loading, CSV export, and V1 to V2 migration
 */

const fc = require('fast-check');

// Mock Chrome storage API
const mockStorage = {
  data: {},
  local: {
    get: jest.fn(async (keys) => {
      if (typeof keys === 'string') {
        return { [keys]: mockStorage.data[keys] };
      }
      if (Array.isArray(keys)) {
        const result = {};
        for (const key of keys) {
          result[key] = mockStorage.data[key];
        }
        return result;
      }
      // Return all data if no keys specified
      return { ...mockStorage.data };
    }),
    set: jest.fn(async (items) => {
      Object.assign(mockStorage.data, items);
    })
  },
  onChanged: {
    addListener: jest.fn()
  }
};

// Mock Chrome tabs API
const mockTabs = {
  get: jest.fn(),
  query: jest.fn(),
  onActivated: { addListener: jest.fn() },
  onUpdated: { addListener: jest.fn() }
};

// Mock Chrome windows API
const mockWindows = {
  WINDOW_ID_NONE: -1,
  onFocusChanged: { addListener: jest.fn() }
};

// Mock Chrome action API
const mockAction = {
  setBadgeText: jest.fn(),
  setBadgeBackgroundColor: jest.fn()
};

// Mock Chrome runtime API
const mockRuntime = {
  onStartup: { addListener: jest.fn() },
  onInstalled: { addListener: jest.fn() }
};

global.chrome = {
  storage: mockStorage,
  tabs: mockTabs,
  windows: mockWindows,
  action: mockAction,
  runtime: mockRuntime
};

// Import storage functions (V1 and V2)
const {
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
  resetWeek,
  // V2 functions
  STORAGE_VERSION,
  DEFAULT_CATEGORIES,
  getStorageVersion,
  setStorageVersion,
  migrateIfNeeded,
  migrateV1ToV2,
  getCategories,
  setCategories,
  getDomainCategories,
  setDomainCategories
} = require('./storage');

// Import domain utilities
const {
  extractDomain,
  normalizeDomain,
  validateDomain: validateDomainV2,
  getFaviconUrl
} = require('./domainUtils');

// Import category manager
const {
  getCategories: getCategoriesFromManager,
  addCategory,
  updateCategory,
  deleteCategory,
  assignDomainToCategory,
  getDomainCategory,
  getDomainsInCategory,
  removeDomainFromCategory
} = require('./categoryManager');

// Import statistics calculator
const {
  calculateDomainPercentages,
  calculateCategoryPercentages,
  calculateCategoryDomainPercentages,
  aggregateTimeRecords,
  getStatsForDateRange
} = require('./statsCalculator');

// Import CSV exporter
const {
  generateCSV,
  generateFilename,
  UTF8_BOM,
  CSV_HEADERS,
  formatTimeForCSV
} = require('./csvExporter');

// Reset mock storage before each test
beforeEach(() => {
  mockStorage.data = {};
  jest.clearAllMocks();
});

// ============ Integration Test: Complete Tracking Flow ============

describe('Integration: Complete Tracking Flow', () => {
  /**
   * Tests the complete flow from domain configuration to time tracking
   */
  test('domain configuration to time tracking flow', async () => {
    // Step 1: Add waste domains
    const domains = ['youtube.com', 'facebook.com', 'twitter.com'];
    
    for (const domain of domains) {
      expect(validateDomain(domain)).toBe(true);
      await addWasteDomain(domain);
    }
    
    const savedDomains = await getWasteDomains();
    expect(savedDomains).toEqual(domains);
    
    // Step 2: Simulate time tracking on waste domains
    await addTime('youtube.com', 3600); // 1 hour
    await addTime('facebook.com', 1800); // 30 minutes
    await addTime('twitter.com', 900);   // 15 minutes
    
    // Step 3: Verify time records
    const todayRecord = await getTodayRecord();
    expect(todayRecord['youtube.com']).toBe(3600);
    expect(todayRecord['facebook.com']).toBe(1800);
    expect(todayRecord['twitter.com']).toBe(900);
    
    // Step 4: Verify total calculation
    const total = calculateTodayTotal(todayRecord);
    expect(total).toBe(6300); // 1h 45m in seconds
    
    // Step 5: Verify time formatting
    expect(formatTime(total)).toBe('1h 45m 0s');
  });

  test('time accumulation across multiple sessions', async () => {
    // Session 1: Add initial time
    await addTime('youtube.com', 1800);
    
    let record = await getTodayRecord();
    expect(record['youtube.com']).toBe(1800);
    
    // Session 2: Add more time to same domain
    await addTime('youtube.com', 1200);
    
    record = await getTodayRecord();
    expect(record['youtube.com']).toBe(3000); // Accumulated
    
    // Session 3: Add time to different domain
    await addTime('facebook.com', 600);
    
    record = await getTodayRecord();
    expect(record['youtube.com']).toBe(3000);
    expect(record['facebook.com']).toBe(600);
    
    // Verify total
    const total = calculateTodayTotal(record);
    expect(total).toBe(3600); // 1 hour total
  });
});

// ============ Integration Test: UI Interaction Flow ============

describe('Integration: UI Interaction Flow', () => {
  /**
   * Tests the flow of domain management through Options UI
   */
  test('domain CRUD operations flow', async () => {
    // Create: Add domains
    await addWasteDomain('youtube.com');
    await addWasteDomain('facebook.com');
    
    let domains = await getWasteDomains();
    expect(domains).toHaveLength(2);
    expect(domains).toContain('youtube.com');
    expect(domains).toContain('facebook.com');
    
    // Read: Verify domains are persisted
    const freshDomains = await getWasteDomains();
    expect(freshDomains).toEqual(domains);
    
    // Update: Edit a domain (remove old, add new)
    await removeWasteDomain('facebook.com');
    await addWasteDomain('twitter.com');
    
    domains = await getWasteDomains();
    expect(domains).toContain('youtube.com');
    expect(domains).toContain('twitter.com');
    expect(domains).not.toContain('facebook.com');
    
    // Delete: Remove a domain
    await removeWasteDomain('youtube.com');
    
    domains = await getWasteDomains();
    expect(domains).toHaveLength(1);
    expect(domains).toContain('twitter.com');
  });

  test('validation prevents invalid domain additions', async () => {
    // Try to add invalid domains
    const invalidDomains = ['', '   ', 'invalid', '.com', 'test.'];
    
    for (const domain of invalidDomains) {
      expect(validateDomain(domain)).toBe(false);
    }
    
    // Add a valid domain
    await addWasteDomain('youtube.com');
    
    // Try to add duplicate
    const domains = await getWasteDomains();
    expect(isDuplicate('youtube.com', domains)).toBe(true);
    expect(isDuplicate('facebook.com', domains)).toBe(false);
  });

  test('statistics display flow', async () => {
    // Setup: Add time records for multiple days
    const today = new Date();
    const todayKey = getDateKey(today);
    
    // Simulate records for the past week
    const timeRecords = {};
    
    // Today
    timeRecords[todayKey] = {
      'youtube.com': 3600,
      'facebook.com': 1800
    };
    
    // Yesterday
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    timeRecords[getDateKey(yesterday)] = {
      'youtube.com': 2400,
      'twitter.com': 1200
    };
    
    // 2 days ago
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(today.getDate() - 2);
    timeRecords[getDateKey(twoDaysAgo)] = {
      'youtube.com': 1800
    };
    
    mockStorage.data = { timeRecords };
    
    // Test today's record
    const todayRecord = await getTodayRecord();
    expect(calculateTodayTotal(todayRecord)).toBe(5400); // 1.5 hours
    
    // Test week records
    const weekRecords = await getWeekRecords();
    expect(weekRecords.length).toBe(7);
    
    // Test week average
    const weekAverage = calculateWeekAverage(weekRecords);
    // Total: 5400 + 3600 + 1800 = 10800 seconds across 3 days
    expect(weekAverage).toBe(Math.round(10800 / 3));
  });
});

// ============ Integration Test: Data Persistence ============

describe('Integration: Data Persistence', () => {
  /**
   * Tests data persistence across storage operations
   */
  test('domain list persistence', async () => {
    // Add domains
    await setWasteDomains(['youtube.com', 'facebook.com']);
    
    // Verify persistence
    const domains = await getWasteDomains();
    expect(domains).toEqual(['youtube.com', 'facebook.com']);
    
    // Modify and verify
    await addWasteDomain('twitter.com');
    const updatedDomains = await getWasteDomains();
    expect(updatedDomains).toContain('twitter.com');
  });

  test('time records persistence', async () => {
    // Add time
    await addTime('youtube.com', 1000);
    await addTime('youtube.com', 500);
    await addTime('facebook.com', 300);
    
    // Verify persistence
    const records = await getTimeRecords();
    const todayKey = getDateKey(new Date());
    
    expect(records[todayKey]['youtube.com']).toBe(1500);
    expect(records[todayKey]['facebook.com']).toBe(300);
  });

  test('reset operations preserve correct data', async () => {
    const today = new Date();
    const todayKey = getDateKey(today);
    
    // Setup: Create records for today and past days
    const timeRecords = {};
    
    // Today
    timeRecords[todayKey] = { 'youtube.com': 3600 };
    
    // 10 days ago (outside current week)
    const oldDate = new Date(today);
    oldDate.setDate(today.getDate() - 10);
    const oldKey = getDateKey(oldDate);
    timeRecords[oldKey] = { 'facebook.com': 1800 };
    
    mockStorage.data = { timeRecords };
    
    // Reset today
    await resetToday();
    
    let records = await getTimeRecords();
    expect(records[todayKey]).toBeUndefined();
    expect(records[oldKey]).toEqual({ 'facebook.com': 1800 });
    
    // Restore today's record for week reset test
    mockStorage.data.timeRecords[todayKey] = { 'youtube.com': 3600 };
    
    // Reset week
    await resetWeek();
    
    records = await getTimeRecords();
    expect(records[todayKey]).toBeUndefined();
    expect(records[oldKey]).toEqual({ 'facebook.com': 1800 }); // Old record preserved
  });
});

// ============ Integration Test: Service Worker Communication ============

describe('Integration: Service Worker Communication', () => {
  /**
   * Tests the communication between Service Worker and Storage
   */
  test('domain list check for tracking', async () => {
    // Setup waste domains
    await setWasteDomains(['youtube.com', 'facebook.com']);
    
    // Simulate domain check (as Service Worker would do)
    const wasteDomains = await getWasteDomains();
    
    const checkDomain = (domain) => {
      return wasteDomains.some(wd => domain.includes(wd) || wd.includes(domain));
    };
    
    expect(checkDomain('youtube.com')).toBe(true);
    expect(checkDomain('www.youtube.com')).toBe(true);
    expect(checkDomain('facebook.com')).toBe(true);
    expect(checkDomain('google.com')).toBe(false);
    expect(checkDomain('twitter.com')).toBe(false);
  });

  test('time record updates from Service Worker', async () => {
    // Simulate Service Worker adding time
    const domain = 'youtube.com';
    
    // First tick
    await addTime(domain, 1);
    let record = await getTodayRecord();
    expect(record[domain]).toBe(1);
    
    // Multiple ticks
    for (let i = 0; i < 59; i++) {
      await addTime(domain, 1);
    }
    
    record = await getTodayRecord();
    expect(record[domain]).toBe(60); // 1 minute
    
    // Verify formatting
    expect(formatTime(record[domain])).toBe('1m 0s');
  });
});

// ============ Property-Based Integration Tests ============

describe('Integration: Property-Based Tests', () => {
  const validDomainArb = fc.tuple(
    fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), { minLength: 1, maxLength: 10 }),
    fc.constantFrom('.com', '.org', '.net', '.io', '.co')
  ).map(([name, tld]) => name + tld);

  test('domain operations maintain list integrity', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(validDomainArb, { minLength: 1, maxLength: 10 }),
        async (domains) => {
          mockStorage.data = {};
          
          // Add all domains
          const uniqueDomains = [...new Set(domains)];
          for (const domain of uniqueDomains) {
            await addWasteDomain(domain);
          }
          
          // Verify all domains are present
          const savedDomains = await getWasteDomains();
          expect(savedDomains.length).toBe(uniqueDomains.length);
          
          for (const domain of uniqueDomains) {
            expect(savedDomains).toContain(domain);
          }
          
          // Remove half the domains
          const toRemove = uniqueDomains.slice(0, Math.floor(uniqueDomains.length / 2));
          for (const domain of toRemove) {
            await removeWasteDomain(domain);
          }
          
          // Verify remaining domains
          const remainingDomains = await getWasteDomains();
          expect(remainingDomains.length).toBe(uniqueDomains.length - toRemove.length);
          
          for (const domain of toRemove) {
            expect(remainingDomains).not.toContain(domain);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  test('time tracking maintains data consistency', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            domain: validDomainArb,
            seconds: fc.integer({ min: 1, max: 3600 })
          }),
          { minLength: 1, maxLength: 20 }
        ),
        async (timeEntries) => {
          mockStorage.data = {};
          
          // Add all time entries
          for (const { domain, seconds } of timeEntries) {
            await addTime(domain, seconds);
          }
          
          // Calculate expected totals per domain
          const expectedTotals = {};
          for (const { domain, seconds } of timeEntries) {
            expectedTotals[domain] = (expectedTotals[domain] || 0) + seconds;
          }
          
          // Verify stored values match expected
          const record = await getTodayRecord();
          
          for (const [domain, expectedSeconds] of Object.entries(expectedTotals)) {
            expect(record[domain]).toBe(expectedSeconds);
          }
          
          // Verify total calculation
          const expectedTotal = Object.values(expectedTotals).reduce((sum, s) => sum + s, 0);
          expect(calculateTodayTotal(record)).toBe(expectedTotal);
        }
      ),
      { numRuns: 50 }
    );
  });
});


// ============ V2 Integration Tests ============

// ============ Integration Test: Domain Detection to Categorization Flow ============

describe('Integration V2: Domain Detection to Categorization Flow', () => {
  /**
   * Tests the complete flow from URL detection to domain categorization
   */
  test('complete domain detection and categorization flow', async () => {
    // Initialize V2 storage
    mockStorage.data = {
      version: 2,
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true }
      ],
      domainCategories: {},
      timeRecords: {}
    };

    // Step 1: Simulate detecting current tab URL
    const tabUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    
    // Step 2: Extract domain from URL
    const extractedDomain = extractDomain(tabUrl);
    expect(extractedDomain).toBe('youtube.com');
    
    // Step 3: Validate the domain
    expect(validateDomainV2(extractedDomain)).toBe(true);
    
    // Step 4: Assign domain to category
    await assignDomainToCategory(extractedDomain, 'waste');
    
    // Step 5: Verify domain is in the correct category
    const category = await getDomainCategory(extractedDomain);
    expect(category).not.toBeNull();
    expect(category.id).toBe('waste');
    expect(category.name).toBe('浪費時間');
    
    // Step 6: Verify domain appears in category's domain list
    const domainsInWaste = await getDomainsInCategory('waste');
    expect(domainsInWaste).toContain('youtube.com');
    
    // Step 7: Track time on the domain
    await addTime('youtube.com', 3600);
    
    // Step 8: Verify time is recorded
    const todayRecord = await getTodayRecord();
    expect(todayRecord['youtube.com']).toBe(3600);
  });

  test('domain re-categorization flow', async () => {
    // Initialize with a domain already categorized
    mockStorage.data = {
      version: 2,
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true }
      ],
      domainCategories: {
        'github.com': 'waste'
      },
      timeRecords: {}
    };

    // Verify initial category
    let category = await getDomainCategory('github.com');
    expect(category.id).toBe('waste');
    
    // Re-categorize to focus
    await assignDomainToCategory('github.com', 'focus');
    
    // Verify new category
    category = await getDomainCategory('github.com');
    expect(category.id).toBe('focus');
    expect(category.name).toBe('專注時間');
    
    // Verify domain is no longer in waste category
    const wastedomains = await getDomainsInCategory('waste');
    expect(wastedomains).not.toContain('github.com');
    
    // Verify domain is in focus category
    const focusDomains = await getDomainsInCategory('focus');
    expect(focusDomains).toContain('github.com');
  });

  test('multiple URL formats extract to same domain', async () => {
    const urls = [
      'https://www.youtube.com/watch?v=abc',
      'http://youtube.com/channel/xyz',
      'https://youtube.com',
      'www.youtube.com',
      'youtube.com'
    ];

    const extractedDomains = urls.map(url => extractDomain(url));
    
    // All should extract to 'youtube.com'
    for (const domain of extractedDomains) {
      expect(domain).toBe('youtube.com');
    }
  });

  test('favicon URL generation for categorized domains', async () => {
    const domain = 'github.com';
    const faviconUrl = getFaviconUrl(domain);
    
    expect(faviconUrl).toContain('https://www.google.com/s2/favicons');
    expect(faviconUrl).toContain('domain=github.com');
    expect(faviconUrl).toContain('sz=32');
  });
});

// ============ Integration Test: Dashboard Data Loading ============

describe('Integration V2: Dashboard Data Loading', () => {
  /**
   * Tests Dashboard data loading with categories and statistics
   */
  test('load dashboard statistics with categories', async () => {
    const today = new Date();
    const todayKey = getDateKey(today);
    
    // Setup V2 data
    mockStorage.data = {
      version: 2,
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true }
      ],
      domainCategories: {
        'youtube.com': 'waste',
        'facebook.com': 'waste',
        'github.com': 'focus',
        'stackoverflow.com': 'focus'
      },
      timeRecords: {
        [todayKey]: {
          'youtube.com': 3600,
          'facebook.com': 1800,
          'github.com': 7200,
          'stackoverflow.com': 900
        }
      }
    };

    // Load today's record
    const todayRecord = await getTodayRecord();
    
    // Calculate domain percentages
    const domainStats = calculateDomainPercentages(todayRecord);
    expect(domainStats.length).toBe(4);
    
    // Verify percentage sum is 100%
    const totalPercentage = domainStats.reduce((sum, d) => sum + d.percentage, 0);
    expect(totalPercentage).toBeCloseTo(100, 5);
    
    // Load categories
    const categories = await getCategories();
    const domainCategories = await getDomainCategories();
    
    // Calculate category percentages
    const categoryStats = calculateCategoryPercentages(todayRecord, domainCategories, categories);
    
    // Verify category stats
    const wasteStats = categoryStats.find(c => c.category.id === 'waste');
    const focusStats = categoryStats.find(c => c.category.id === 'focus');
    
    expect(wasteStats.seconds).toBe(5400); // youtube + facebook
    expect(focusStats.seconds).toBe(8100); // github + stackoverflow
    
    // Verify category percentage sum is 100%
    const categoryTotalPercentage = categoryStats.reduce((sum, c) => sum + c.percentage, 0);
    expect(categoryTotalPercentage).toBeCloseTo(100, 5);
  });

  test('load category breakdown statistics', async () => {
    const today = new Date();
    const todayKey = getDateKey(today);
    
    mockStorage.data = {
      version: 2,
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true }
      ],
      domainCategories: {
        'youtube.com': 'waste',
        'facebook.com': 'waste',
        'twitter.com': 'waste'
      },
      timeRecords: {
        [todayKey]: {
          'youtube.com': 3600,
          'facebook.com': 1800,
          'twitter.com': 600
        }
      }
    };

    const todayRecord = await getTodayRecord();
    const domainCategories = await getDomainCategories();
    
    // Calculate breakdown within waste category
    const wasteBreakdown = calculateCategoryDomainPercentages(todayRecord, 'waste', domainCategories);
    
    expect(wasteBreakdown.length).toBe(3);
    
    // Verify percentages within category
    const youtubeStats = wasteBreakdown.find(d => d.domain === 'youtube.com');
    expect(youtubeStats.seconds).toBe(3600);
    expect(youtubeStats.percentage).toBeCloseTo(60, 1); // 3600/6000 = 60%
    
    // Verify breakdown percentage sum is 100%
    const breakdownTotal = wasteBreakdown.reduce((sum, d) => sum + d.percentage, 0);
    expect(breakdownTotal).toBeCloseTo(100, 5);
  });

  test('load date range statistics', async () => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(today.getDate() - 2);
    
    mockStorage.data = {
      version: 2,
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true }
      ],
      domainCategories: {
        'youtube.com': 'waste'
      },
      timeRecords: {
        [getDateKey(today)]: { 'youtube.com': 3600 },
        [getDateKey(yesterday)]: { 'youtube.com': 2400 },
        [getDateKey(twoDaysAgo)]: { 'youtube.com': 1800 }
      }
    };

    // Get stats for date range (yesterday to today)
    const stats = await getStatsForDateRange(yesterday, today);
    
    // Should only include yesterday and today
    expect(stats.records.length).toBe(2);
    
    // Aggregated should sum youtube.com time
    expect(stats.aggregated['youtube.com']).toBe(6000); // 3600 + 2400
  });
});

// ============ Integration Test: CSV Export Flow ============

describe('Integration V2: CSV Export Flow', () => {
  /**
   * Tests the complete CSV export flow
   */
  test('generate CSV with categories and time records', async () => {
    // Use explicit date strings to avoid timezone issues
    const startDate = new Date(2024, 0, 1); // Jan 1, 2024
    const endDate = new Date(2024, 0, 3);   // Jan 3, 2024
    
    const data = {
      timeRecords: {
        '2024-01-01': {
          'youtube.com': 3600,
          'facebook.com': 1800
        },
        '2024-01-02': {
          'youtube.com': 2400,
          'github.com': 7200
        },
        '2024-01-03': {
          'github.com': 3600
        }
      },
      domainCategories: {
        'youtube.com': 'waste',
        'facebook.com': 'waste',
        'github.com': 'focus'
      },
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true }
      ]
    };

    const csv = generateCSV(data, startDate, endDate);
    
    // Verify UTF-8 BOM
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    
    // Verify header row
    expect(csv).toContain(CSV_HEADERS.join(','));
    
    // Verify data rows
    expect(csv).toContain('2024-01-01');
    expect(csv).toContain('youtube.com');
    expect(csv).toContain('浪費時間');
    expect(csv).toContain('github.com');
    expect(csv).toContain('專注時間');
    
    // Verify formatted time (format is "1h" for 3600 seconds)
    expect(csv).toContain('1h');
    expect(csv).toContain('2h'); // 7200 seconds
    
    // Count data rows (should be 5 domain-date combinations)
    const lines = csv.split('\n');
    expect(lines.length).toBe(6); // 1 header + 5 data rows
  });

  test('generate correct filename format', () => {
    // Use explicit date constructor to avoid timezone issues
    const startDate = new Date(2024, 0, 15); // Jan 15, 2024
    const endDate = new Date(2024, 0, 31);   // Jan 31, 2024
    
    const filename = generateFilename(startDate, endDate);
    
    expect(filename).toBe('time-tracker-2024-01-15-to-2024-01-31.csv');
  });

  test('CSV handles empty date range', () => {
    const startDate = new Date(2024, 1, 1);  // Feb 1, 2024
    const endDate = new Date(2024, 1, 28);   // Feb 28, 2024
    
    const data = {
      timeRecords: {
        '2024-01-15': { 'youtube.com': 3600 } // Outside range
      },
      domainCategories: {},
      categories: []
    };

    const csv = generateCSV(data, startDate, endDate);
    
    // Should only have BOM and header
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    const lines = csv.split('\n');
    expect(lines.length).toBe(1); // Only header row
  });

  test('CSV escapes special characters', () => {
    const startDate = new Date(2024, 0, 1); // Jan 1, 2024
    const endDate = new Date(2024, 0, 1);   // Jan 1, 2024
    
    const data = {
      timeRecords: {
        '2024-01-01': {
          'test.com': 100
        }
      },
      domainCategories: {
        'test.com': 'custom'
      },
      categories: [
        { id: 'custom', name: '類別, 含逗號', color: '#000' }
      ]
    };

    const csv = generateCSV(data, startDate, endDate);
    
    // Category name with comma should be quoted
    expect(csv).toContain('"類別, 含逗號"');
  });
});

// ============ Integration Test: V1 to V2 Migration Flow ============

describe('Integration V2: V1 to V2 Migration Flow', () => {
  /**
   * Tests the complete V1 to V2 data migration
   */
  test('migrate V1 data to V2 format', async () => {
    // Setup V1 data
    mockStorage.data = {
      wasteDomains: ['youtube.com', 'facebook.com', 'twitter.com'],
      timeRecords: {
        '2024-01-15': {
          'youtube.com': 3600,
          'facebook.com': 1800
        },
        '2024-01-16': {
          'youtube.com': 2400
        }
      }
    };

    // Verify no version (V1)
    const initialVersion = await getStorageVersion();
    expect(initialVersion).toBe(1);
    
    // Run migration
    const migrated = await migrateIfNeeded();
    expect(migrated).toBe(true);
    
    // Verify version updated to V3 (migration goes V1 → V2 → V3)
    const newVersion = await getStorageVersion();
    expect(newVersion).toBe(3);
    
    // Verify categories initialized
    const categories = await getCategories();
    expect(categories.length).toBeGreaterThanOrEqual(2);
    expect(categories.find(c => c.id === 'waste')).toBeDefined();
    expect(categories.find(c => c.id === 'focus')).toBeDefined();
    
    // Verify domains migrated to waste category
    const domainCategories = await getDomainCategories();
    expect(domainCategories['youtube.com']).toBe('waste');
    expect(domainCategories['facebook.com']).toBe('waste');
    expect(domainCategories['twitter.com']).toBe('waste');
    
    // Verify time records preserved (now in V3 format)
    const timeRecords = await getTimeRecords();
    expect(timeRecords['2024-01-15']['youtube.com'].total).toBe(3600);
    expect(timeRecords['2024-01-15']['facebook.com'].total).toBe(1800);
    expect(timeRecords['2024-01-16']['youtube.com'].total).toBe(2400);
  });

  test('migration is idempotent', async () => {
    // Setup V3 data (already migrated)
    mockStorage.data = {
      version: 3,
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true }
      ],
      domainCategories: {
        'youtube.com': 'waste'
      },
      timeRecords: {
        '2024-01-15': { 'youtube.com': { total: 3600, hourly: {} } }
      }
    };

    // Run migration (should not change anything)
    const migrated = await migrateIfNeeded();
    expect(migrated).toBe(false);
    
    // Verify data unchanged
    const domainCategories = await getDomainCategories();
    expect(domainCategories['youtube.com']).toBe('waste');
    
    const timeRecords = await getTimeRecords();
    expect(timeRecords['2024-01-15']['youtube.com'].total).toBe(3600);
  });

  test('migration preserves existing V2 data when partial', async () => {
    // Setup partial V2 data (some domains already categorized)
    mockStorage.data = {
      version: 1, // Still V1
      wasteDomains: ['youtube.com', 'facebook.com', 'newdomain.com'],
      domainCategories: {
        'youtube.com': 'focus' // Already categorized differently
      },
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true }
      ],
      timeRecords: {}
    };

    // Run migration
    await migrateIfNeeded();
    
    // Verify existing categorization preserved
    const domainCategories = await getDomainCategories();
    expect(domainCategories['youtube.com']).toBe('focus'); // Preserved
    expect(domainCategories['facebook.com']).toBe('waste'); // Migrated
    expect(domainCategories['newdomain.com']).toBe('waste'); // Migrated
  });

  test('migration handles empty V1 data', async () => {
    // Setup empty V1 data
    mockStorage.data = {};

    // Run migration
    const migrated = await migrateIfNeeded();
    expect(migrated).toBe(true);
    
    // Verify default categories created
    const categories = await getCategories();
    expect(categories.length).toBeGreaterThanOrEqual(2);
    
    // Verify empty domain categories
    const domainCategories = await getDomainCategories();
    expect(Object.keys(domainCategories).length).toBe(0);
    
    // Verify version set to V3
    const version = await getStorageVersion();
    expect(version).toBe(3);
  });
});

// ============ Integration Test: End-to-End Category Management ============

describe('Integration V2: End-to-End Category Management', () => {
  /**
   * Tests complete category lifecycle with domains
   */
  test('create category, assign domains, track time, delete category', async () => {
    // Initialize V2 storage
    mockStorage.data = {
      version: 2,
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true }
      ],
      domainCategories: {},
      timeRecords: {}
    };

    // Step 1: Create a new category
    const newCategory = await addCategory('學習', '#3498db');
    expect(newCategory.id).toMatch(/^cat_/);
    expect(newCategory.name).toBe('學習');
    expect(newCategory.color).toBe('#3498db');
    expect(newCategory.isDefault).toBe(false);
    
    // Step 2: Assign domains to the new category
    await assignDomainToCategory('coursera.com', newCategory.id);
    await assignDomainToCategory('udemy.com', newCategory.id);
    
    // Step 3: Verify domains are in the category
    const domainsInCategory = await getDomainsInCategory(newCategory.id);
    expect(domainsInCategory).toContain('coursera.com');
    expect(domainsInCategory).toContain('udemy.com');
    
    // Step 4: Track time on categorized domains
    await addTime('coursera.com', 3600);
    await addTime('udemy.com', 1800);
    
    // Step 5: Verify statistics
    const todayRecord = await getTodayRecord();
    const categories = await getCategories();
    const domainCategories = await getDomainCategories();
    
    const categoryStats = calculateCategoryPercentages(todayRecord, domainCategories, categories);
    const learningStats = categoryStats.find(c => c.category.id === newCategory.id);
    
    expect(learningStats.seconds).toBe(5400);
    
    // Step 6: Delete the category
    await deleteCategory(newCategory.id);
    
    // Step 7: Verify category removed
    const updatedCategories = await getCategories();
    expect(updatedCategories.find(c => c.id === newCategory.id)).toBeUndefined();
    
    // Step 8: Verify domains unassigned
    const updatedDomainCategories = await getDomainCategories();
    expect(updatedDomainCategories['coursera.com']).toBeUndefined();
    expect(updatedDomainCategories['udemy.com']).toBeUndefined();
  });

  test('cannot delete default categories', async () => {
    mockStorage.data = {
      version: 2,
      categories: [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true }
      ],
      domainCategories: {},
      timeRecords: {}
    };

    // Attempt to delete default category should throw
    await expect(deleteCategory('waste')).rejects.toThrow('無法刪除預設類別');
    await expect(deleteCategory('focus')).rejects.toThrow('無法刪除預設類別');
    
    // Verify categories still exist
    const categories = await getCategories();
    expect(categories.find(c => c.id === 'waste')).toBeDefined();
    expect(categories.find(c => c.id === 'focus')).toBeDefined();
  });
});
