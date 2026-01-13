/**
 * Property-Based Tests for Storage Service
 * Feature: time-waste-tracker
 * Uses fast-check for property-based testing
 */

const fc = require('fast-check');

// Mock Chrome storage API
const mockStorage = {
  data: {},
  local: {
    get: jest.fn(async (key) => {
      if (typeof key === 'string') {
        return { [key]: mockStorage.data[key] };
      }
      return mockStorage.data;
    }),
    set: jest.fn(async (items) => {
      Object.assign(mockStorage.data, items);
    })
  }
};

global.chrome = { storage: mockStorage };

// Import storage functions after mocking
const {
  getWasteDomains,
  setWasteDomains,
  addWasteDomain,
  removeWasteDomain,
  validateDomain,
  isDuplicate
} = require('./storage');

// Reset mock storage before each test
beforeEach(() => {
  mockStorage.data = {};
  jest.clearAllMocks();
});

// Arbitrary for generating valid domain strings
const validDomainArb = fc.tuple(
  fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), { minLength: 1, maxLength: 10 }),
  fc.constantFrom('.com', '.org', '.net', '.io', '.co')
).map(([name, tld]) => name + tld);

// Arbitrary for generating invalid domain strings
const invalidDomainArb = fc.oneof(
  fc.constant(''),
  fc.constant('   '),
  fc.constant('invalid'),
  fc.constant('.com'),
  fc.constant('test.'),
  fc.constant('-test.com'),
  fc.constant('test-.com')
);

describe('Feature: time-waste-tracker, Property 1: Domain List Add Operation', () => {
  /**
   * Property 1: Domain List Add Operation
   * For any valid domain string not already in the waste domain list,
   * adding it should result in the list containing that domain and
   * the list length increasing by exactly one.
   * Validates: Requirements 1.2
   */
  test('adding a valid domain increases list length by one and list contains the domain', async () => {
    await fc.assert(
      fc.asyncProperty(
        validDomainArb,
        fc.array(validDomainArb, { maxLength: 10 }),
        async (newDomain, existingDomains) => {
          // Setup: ensure unique existing domains and newDomain is not in the list
          const uniqueExisting = [...new Set(existingDomains)].filter(d => d !== newDomain);
          mockStorage.data = { wasteDomains: [...uniqueExisting] };
          
          const initialLength = uniqueExisting.length;
          
          // Act
          const result = await addWasteDomain(newDomain);
          const finalDomains = await getWasteDomains();
          
          // Assert
          expect(result).toBe(true);
          expect(finalDomains.length).toBe(initialLength + 1);
          expect(finalDomains).toContain(newDomain);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Feature: time-waste-tracker, Property 2: Domain List Delete Operation', () => {
  /**
   * Property 2: Domain List Delete Operation
   * For any domain currently in the waste domain list, deleting it should
   * result in the list no longer containing that domain and the list length
   * decreasing by exactly one.
   * Validates: Requirements 1.3
   */
  test('deleting an existing domain decreases list length by one and removes the domain', async () => {
    await fc.assert(
      fc.asyncProperty(
        validDomainArb,
        fc.array(validDomainArb, { maxLength: 10 }),
        async (domainToDelete, otherDomains) => {
          // Setup: ensure domainToDelete is in the list
          const uniqueOthers = [...new Set(otherDomains)].filter(d => d !== domainToDelete);
          const initialDomains = [domainToDelete, ...uniqueOthers];
          mockStorage.data = { wasteDomains: [...initialDomains] };
          
          const initialLength = initialDomains.length;
          
          // Act
          await removeWasteDomain(domainToDelete);
          const finalDomains = await getWasteDomains();
          
          // Assert
          expect(finalDomains.length).toBe(initialLength - 1);
          expect(finalDomains).not.toContain(domainToDelete);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Feature: time-waste-tracker, Property 3: Invalid Domain Rejection', () => {
  /**
   * Property 3: Invalid Domain Rejection
   * For any invalid domain string (empty string, whitespace-only, or malformed format),
   * attempting to add it should fail and the domain list should remain unchanged.
   * Validates: Requirements 1.5, 1.6
   */
  test('invalid domains are rejected by validateDomain', () => {
    fc.assert(
      fc.property(invalidDomainArb, (invalidDomain) => {
        expect(validateDomain(invalidDomain)).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  test('duplicate domains are detected by isDuplicate', () => {
    fc.assert(
      fc.property(
        validDomainArb,
        fc.array(validDomainArb, { maxLength: 10 }),
        (domain, otherDomains) => {
          const listWithDomain = [domain, ...otherDomains];
          expect(isDuplicate(domain, listWithDomain)).toBe(true);
          
          const listWithoutDomain = otherDomains.filter(d => d !== domain);
          expect(isDuplicate(domain, listWithoutDomain)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});


// Import additional functions for Property 4-6 tests
const {
  getTimeRecords,
  getTodayRecord,
  getWeekRecords,
  addTime,
  calculateTodayTotal,
  calculateWeekAverage,
  formatTime,
  getDateKey
} = require('./storage');

// Arbitrary for generating time records
const domainTimeArb = fc.record({
  domain: validDomainArb,
  seconds: fc.integer({ min: 0, max: 86400 }) // 0 to 24 hours in seconds
});

const dayRecordArb = fc.array(domainTimeArb, { maxLength: 5 }).map(entries => {
  const record = {};
  for (const { domain, seconds } of entries) {
    record[domain] = (record[domain] || 0) + seconds;
  }
  return record;
});

describe('Feature: time-waste-tracker, Property 4: Time Calculation Correctness', () => {
  /**
   * Property 4: Time Calculation Correctness
   * For any DayRecord containing domain-to-seconds mappings, the calculated
   * total should equal the sum of all second values in the record.
   * Validates: Requirements 4.2
   */
  test('calculateTodayTotal returns sum of all domain seconds', () => {
    fc.assert(
      fc.property(dayRecordArb, (record) => {
        const expectedTotal = Object.values(record).reduce((sum, s) => sum + s, 0);
        const actualTotal = calculateTodayTotal(record);
        expect(actualTotal).toBe(expectedTotal);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: time-waste-tracker, Property 5: Weekly Average Calculation', () => {
  /**
   * Property 5: Weekly Average Calculation
   * For any set of DayRecords for a week, the weekly average should equal
   * the total seconds across all days divided by the number of days with recorded data.
   * Validates: Requirements 4.3
   */
  test('calculateWeekAverage returns correct average for days with data', () => {
    fc.assert(
      fc.property(
        fc.array(dayRecordArb, { minLength: 1, maxLength: 7 }),
        (dayRecords) => {
          // Format records as expected by calculateWeekAverage
          const weekRecords = dayRecords.map((record, i) => ({
            date: `2024-01-${String(i + 1).padStart(2, '0')}`,
            record
          }));
          
          // Calculate expected average
          let totalSeconds = 0;
          let daysWithData = 0;
          for (const { record } of weekRecords) {
            const dayTotal = Object.values(record).reduce((sum, s) => sum + s, 0);
            if (dayTotal > 0) {
              totalSeconds += dayTotal;
              daysWithData++;
            }
          }
          const expectedAverage = daysWithData > 0 ? Math.round(totalSeconds / daysWithData) : 0;
          
          const actualAverage = calculateWeekAverage(weekRecords);
          expect(actualAverage).toBe(expectedAverage);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Feature: time-waste-tracker, Property 6: Time Record Serialization Round-Trip', () => {
  /**
   * Property 6: Time Record Serialization Round-Trip
   * For any valid TimeRecords object, serializing to JSON and then
   * deserializing should produce an equivalent object.
   * Validates: Requirements 4.5, 4.6
   */
  test('JSON serialization round-trip preserves TimeRecords', () => {
    const timeRecordsArb = fc.dictionary(
      fc.date({ min: new Date('2024-01-01'), max: new Date('2024-12-31') })
        .map(d => getDateKey(d)),
      dayRecordArb
    );

    fc.assert(
      fc.property(timeRecordsArb, (timeRecords) => {
        const serialized = JSON.stringify(timeRecords);
        const deserialized = JSON.parse(serialized);
        expect(deserialized).toEqual(timeRecords);
      }),
      { numRuns: 100 }
    );
  });
});


// Import reset functions for Property 7-8 tests
const {
  resetToday,
  resetWeek
} = require('./storage');

describe('Feature: time-waste-tracker, Property 7: Reset Today Isolation', () => {
  /**
   * Property 7: Reset Today Isolation
   * For any TimeRecords with multiple days of data, resetting today should
   * clear only today's record while leaving all other days' records unchanged.
   * Validates: Requirements 5.1
   */
  test('resetToday clears only today record, preserving other days', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(dayRecordArb, { minLength: 1, maxLength: 5 }),
        dayRecordArb,
        async (pastRecords, todayRecord) => {
          // Setup: create records for past days and today
          const today = new Date();
          const todayKey = getDateKey(today);
          
          const timeRecords = {};
          // Add past records (1-5 days ago)
          pastRecords.forEach((record, i) => {
            const pastDate = new Date(today);
            pastDate.setDate(today.getDate() - (i + 8)); // 8+ days ago to be outside week
            const pastKey = getDateKey(pastDate);
            timeRecords[pastKey] = record;
          });
          // Add today's record
          timeRecords[todayKey] = todayRecord;
          
          // Store original past records for comparison
          const originalPastRecords = {};
          for (const key of Object.keys(timeRecords)) {
            if (key !== todayKey) {
              originalPastRecords[key] = { ...timeRecords[key] };
            }
          }
          
          mockStorage.data = { timeRecords: JSON.parse(JSON.stringify(timeRecords)) };
          
          // Act
          await resetToday();
          const result = await getTimeRecords();
          
          // Assert: today's record should be cleared
          expect(result[todayKey]).toBeUndefined();
          
          // Assert: past records should be unchanged
          for (const [key, record] of Object.entries(originalPastRecords)) {
            expect(result[key]).toEqual(record);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Feature: time-waste-tracker, Property 8: Reset Week Completeness', () => {
  /**
   * Property 8: Reset Week Completeness
   * For any TimeRecords with data spanning multiple weeks, resetting the
   * current week should clear all records within the current week while
   * leaving previous weeks' records unchanged.
   * Validates: Requirements 5.2
   */
  test('resetWeek clears all records in current week, preserving older records', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(dayRecordArb, { minLength: 1, maxLength: 3 }),
        fc.array(dayRecordArb, { minLength: 1, maxLength: 7 }),
        async (oldRecords, weekRecords) => {
          const today = new Date();
          const timeRecords = {};
          
          // Add old records (more than 7 days ago)
          oldRecords.forEach((record, i) => {
            const oldDate = new Date(today);
            oldDate.setDate(today.getDate() - (i + 10)); // 10+ days ago
            const oldKey = getDateKey(oldDate);
            timeRecords[oldKey] = record;
          });
          
          // Store original old records for comparison
          const originalOldRecords = JSON.parse(JSON.stringify(timeRecords));
          
          // Add current week records (0-6 days ago)
          weekRecords.forEach((record, i) => {
            if (i < 7) {
              const weekDate = new Date(today);
              weekDate.setDate(today.getDate() - i);
              const weekKey = getDateKey(weekDate);
              timeRecords[weekKey] = record;
            }
          });
          
          mockStorage.data = { timeRecords: JSON.parse(JSON.stringify(timeRecords)) };
          
          // Act
          await resetWeek();
          const result = await getTimeRecords();
          
          // Assert: current week records should be cleared
          for (let i = 0; i < 7; i++) {
            const weekDate = new Date(today);
            weekDate.setDate(today.getDate() - i);
            const weekKey = getDateKey(weekDate);
            expect(result[weekKey]).toBeUndefined();
          }
          
          // Assert: old records should be unchanged
          for (const [key, record] of Object.entries(originalOldRecords)) {
            expect(result[key]).toEqual(record);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});


describe('Feature: time-waste-tracker, Property 9: Time Format Consistency', () => {
  /**
   * Property 9: Time Format Consistency
   * For any non-negative integer representing seconds, the formatted time string
   * should correctly represent hours and minutes, and parsing it back should
   * yield the original value (within rounding tolerance).
   * Validates: Requirements 3.1, 6.4
   */
  test('formatTime correctly represents hours and minutes', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 86400 * 7 }), // 0 to 7 days in seconds
        (seconds) => {
          const formatted = formatTime(seconds);
          
          // Parse the formatted string back
          const hourMatch = formatted.match(/(\d+)h/);
          const minuteMatch = formatted.match(/(\d+)m/);
          
          const parsedHours = hourMatch ? parseInt(hourMatch[1], 10) : 0;
          const parsedMinutes = minuteMatch ? parseInt(minuteMatch[1], 10) : 0;
          
          // Calculate expected values
          const expectedHours = Math.floor(seconds / 3600);
          const expectedMinutes = Math.floor((seconds % 3600) / 60);
          
          // Verify the format is correct
          expect(parsedHours).toBe(expectedHours);
          expect(parsedMinutes).toBe(expectedMinutes);
          
          // Verify round-trip (within minute precision)
          const reconstructedSeconds = parsedHours * 3600 + parsedMinutes * 60;
          const originalMinuteFloor = Math.floor(seconds / 60) * 60;
          expect(reconstructedSeconds).toBe(originalMinuteFloor);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('formatTime handles edge cases correctly', () => {
    // Zero seconds
    expect(formatTime(0)).toBe('0s');
    
    // Exactly one hour
    expect(formatTime(3600)).toBe('1h 0m 0s');
    
    // Negative seconds should be treated as 0
    expect(formatTime(-100)).toBe('0s');
  });
});

describe('Feature: time-waste-tracker, Property 10: Date Key Format', () => {
  /**
   * Property 10: Date Key Format
   * For any date used in TimeRecords, the key should follow YYYY-MM-DD format
   * and correctly represent the local date.
   * Validates: Requirements 2.5, 4.1
   */
  test('getDateKey produces valid YYYY-MM-DD format', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }),
        (date) => {
          const dateKey = getDateKey(date);
          
          // Verify format matches YYYY-MM-DD
          const formatRegex = /^\d{4}-\d{2}-\d{2}$/;
          expect(dateKey).toMatch(formatRegex);
          
          // Parse the key back and verify it represents the same date
          const [year, month, day] = dateKey.split('-').map(Number);
          
          expect(year).toBe(date.getFullYear());
          expect(month).toBe(date.getMonth() + 1);
          expect(day).toBe(date.getDate());
        }
      ),
      { numRuns: 100 }
    );
  });

  test('getDateKey produces consistent keys for same date', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }),
        (date) => {
          // Create a new Date object with the same values
          const sameDateCopy = new Date(date.getTime());
          
          const key1 = getDateKey(date);
          const key2 = getDateKey(sameDateCopy);
          
          expect(key1).toBe(key2);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('getDateKey pads month and day with zeros', () => {
    // Test single-digit month
    const jan1 = new Date(2024, 0, 1); // January 1, 2024
    expect(getDateKey(jan1)).toBe('2024-01-01');
    
    // Test single-digit day
    const dec5 = new Date(2024, 11, 5); // December 5, 2024
    expect(getDateKey(dec5)).toBe('2024-12-05');
  });
});


// Import V2 migration functions
const {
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

describe('Feature: time-waste-tracker-v2, Property 7: Data Migration Correctness', () => {
  /**
   * Property 7: Data Migration Correctness
   * For any V1 storage data, migration to V2 should preserve all time records
   * unchanged and assign all existing tracked domains to the default "浪費時間" category.
   * Validates: Requirements 8.3, 8.4, 8.5
   */

  beforeEach(() => {
    mockStorage.data = {};
    jest.clearAllMocks();
  });

  test('migration preserves all time records unchanged', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random time records
        fc.dictionary(
          fc.date({ min: new Date('2024-01-01'), max: new Date('2024-12-31') })
            .map(d => getDateKey(d)),
          dayRecordArb
        ),
        async (timeRecords) => {
          // Setup V1 data (no version field)
          mockStorage.data = {
            wasteDomains: [],
            timeRecords: JSON.parse(JSON.stringify(timeRecords))
          };

          // Act: perform migration
          await migrateV1ToV2();

          // Assert: time records should be preserved exactly
          const result = await chrome.storage.local.get('timeRecords');
          expect(result.timeRecords).toEqual(timeRecords);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('migration assigns all wasteDomains to "浪費時間" category', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random waste domains
        fc.array(validDomainArb, { minLength: 0, maxLength: 10 }),
        async (wasteDomains) => {
          // Ensure unique domains
          const uniqueDomains = [...new Set(wasteDomains)];
          
          // Setup V1 data
          mockStorage.data = {
            wasteDomains: [...uniqueDomains],
            timeRecords: {}
          };

          // Act: perform migration
          await migrateV1ToV2();

          // Assert: all domains should be assigned to 'waste' category
          const domainCategories = await getDomainCategories();
          
          for (const domain of uniqueDomains) {
            expect(domainCategories[domain]).toBe('waste');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('migration initializes default categories', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(validDomainArb, { maxLength: 5 }),
        async (wasteDomains) => {
          // Setup V1 data without categories
          mockStorage.data = {
            wasteDomains: [...new Set(wasteDomains)],
            timeRecords: {}
          };

          // Act: perform migration
          await migrateV1ToV2();

          // Assert: default categories should exist
          const categories = await getCategories();
          
          expect(categories.length).toBeGreaterThanOrEqual(2);
          expect(categories.find(c => c.id === 'waste')).toBeDefined();
          expect(categories.find(c => c.id === 'focus')).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  test('migration sets version to V2', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(validDomainArb, { maxLength: 3 }),
        async (wasteDomains) => {
          // Setup V1 data
          mockStorage.data = {
            wasteDomains: [...new Set(wasteDomains)],
            timeRecords: {}
          };

          // Act: perform V1 → V2 migration only
          await migrateV1ToV2();

          // Assert: version should be set to 2 (not 3, since migrateV1ToV2 only goes to V2)
          const version = await getStorageVersion();
          expect(version).toBe(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('migrateIfNeeded migrates V2 to V3', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(validDomainArb, { maxLength: 3 }),
        async (domains) => {
          const uniqueDomains = [...new Set(domains)];
          const domainCategoriesData = {};
          uniqueDomains.forEach(d => { domainCategoriesData[d] = 'focus'; });

          // Setup V2 data
          mockStorage.data = {
            version: 2,
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: domainCategoriesData,
            timeRecords: {}
          };

          // Act: check if migration is needed (V2 → V3)
          const migrated = await migrateIfNeeded();

          // Assert: should migrate from V2 to V3
          expect(migrated).toBe(true);
          
          // Version should now be 3
          const version = await getStorageVersion();
          expect(version).toBe(3);
          
          // Domain categories should remain unchanged (still 'focus', not 'waste')
          const result = await getDomainCategories();
          for (const domain of uniqueDomains) {
            expect(result[domain]).toBe('focus');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('migration preserves existing domainCategories and only adds new ones from wasteDomains', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(validDomainArb, { minLength: 1, maxLength: 5 }),
        fc.array(validDomainArb, { minLength: 1, maxLength: 5 }),
        async (existingDomains, newWasteDomains) => {
          const uniqueExisting = [...new Set(existingDomains)];
          const uniqueNew = [...new Set(newWasteDomains)].filter(d => !uniqueExisting.includes(d));
          
          // Setup: some domains already have categories, some are in wasteDomains
          const existingDomainCategories = {};
          uniqueExisting.forEach(d => { existingDomainCategories[d] = 'focus'; });

          mockStorage.data = {
            wasteDomains: [...uniqueExisting, ...uniqueNew], // All domains in wasteDomains
            domainCategories: existingDomainCategories, // But some already categorized
            timeRecords: {}
          };

          // Act: perform migration
          await migrateV1ToV2();

          // Assert: existing categories should be preserved
          const result = await getDomainCategories();
          
          for (const domain of uniqueExisting) {
            expect(result[domain]).toBe('focus'); // Should keep 'focus', not change to 'waste'
          }
          
          for (const domain of uniqueNew) {
            expect(result[domain]).toBe('waste'); // New domains should get 'waste'
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});


// Import V3 migration functions
const {
  migrateV2ToV3,
  getTimeRecordValue
} = require('./storage');

// Arbitrary for generating V2 format time records (domain -> number)
const v2DayRecordArb = fc.array(domainTimeArb, { maxLength: 5 }).map(entries => {
  const record = {};
  for (const { domain, seconds } of entries) {
    record[domain] = (record[domain] || 0) + seconds;
  }
  return record;
});

// Arbitrary for generating V3 format time records (domain -> { total, hourly })
const hourKeyArb = fc.integer({ min: 0, max: 23 }).map(h => String(h).padStart(2, '0'));

const v3DomainValueArb = fc.record({
  total: fc.integer({ min: 0, max: 86400 }),
  hourly: fc.dictionary(hourKeyArb, fc.integer({ min: 0, max: 3600 }))
});

const v3DayRecordArb = fc.array(
  fc.tuple(validDomainArb, v3DomainValueArb),
  { maxLength: 5 }
).map(entries => {
  const record = {};
  for (const [domain, value] of entries) {
    record[domain] = value;
  }
  return record;
});

describe('Feature: analytics-page, Property 1: V3 Migration Preserves Totals', () => {
  /**
   * Property 1: V3 Migration Preserves Totals
   * For any V2 time record, after migration to V3 format, the total time for
   * each domain on each day SHALL equal the original V2 value.
   * Validates: Requirements 1.4
   */

  beforeEach(() => {
    mockStorage.data = {};
    jest.clearAllMocks();
  });

  test('V2 to V3 migration preserves total time for each domain', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random V2 time records
        fc.dictionary(
          fc.date({ min: new Date('2024-01-01'), max: new Date('2024-12-31') })
            .map(d => getDateKey(d)),
          v2DayRecordArb
        ),
        async (v2TimeRecords) => {
          // Setup V2 data
          mockStorage.data = {
            version: 2,
            timeRecords: JSON.parse(JSON.stringify(v2TimeRecords))
          };

          // Act: perform V2 → V3 migration
          await migrateV2ToV3();

          // Assert: totals should be preserved
          const result = await chrome.storage.local.get('timeRecords');
          const v3Records = result.timeRecords;

          for (const [dateKey, dayRecord] of Object.entries(v2TimeRecords)) {
            expect(v3Records[dateKey]).toBeDefined();
            for (const [domain, originalSeconds] of Object.entries(dayRecord)) {
              expect(v3Records[dateKey][domain]).toBeDefined();
              expect(v3Records[dateKey][domain].total).toBe(originalSeconds);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('V2 to V3 migration sets hourly to empty object for historical data', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.dictionary(
          fc.date({ min: new Date('2024-01-01'), max: new Date('2024-12-31') })
            .map(d => getDateKey(d)),
          v2DayRecordArb
        ),
        async (v2TimeRecords) => {
          // Setup V2 data
          mockStorage.data = {
            version: 2,
            timeRecords: JSON.parse(JSON.stringify(v2TimeRecords))
          };

          // Act: perform V2 → V3 migration
          await migrateV2ToV3();

          // Assert: hourly should be empty object for migrated data
          const result = await chrome.storage.local.get('timeRecords');
          const v3Records = result.timeRecords;

          for (const [dateKey, dayRecord] of Object.entries(v2TimeRecords)) {
            for (const domain of Object.keys(dayRecord)) {
              expect(v3Records[dateKey][domain].hourly).toEqual({});
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Feature: analytics-page, Property 2: V3 Format Structure', () => {
  /**
   * Property 2: V3 Format Structure
   * For any V3 time record entry, it SHALL have a `total` property (number)
   * and an `hourly` property (object with hour keys "00"-"23").
   * Validates: Requirements 1.3
   */

  beforeEach(() => {
    mockStorage.data = {};
    jest.clearAllMocks();
  });

  test('V3 format has correct structure after migration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.dictionary(
          fc.date({ min: new Date('2024-01-01'), max: new Date('2024-12-31') })
            .map(d => getDateKey(d)),
          v2DayRecordArb
        ),
        async (v2TimeRecords) => {
          // Setup V2 data
          mockStorage.data = {
            version: 2,
            timeRecords: JSON.parse(JSON.stringify(v2TimeRecords))
          };

          // Act: perform V2 → V3 migration
          await migrateV2ToV3();

          // Assert: V3 structure is correct
          const result = await chrome.storage.local.get('timeRecords');
          const v3Records = result.timeRecords;

          for (const [dateKey, dayRecord] of Object.entries(v3Records)) {
            for (const [domain, value] of Object.entries(dayRecord)) {
              // Must have 'total' property as number
              expect(typeof value.total).toBe('number');
              expect(value.total).toBeGreaterThanOrEqual(0);
              
              // Must have 'hourly' property as object
              expect(typeof value.hourly).toBe('object');
              expect(value.hourly).not.toBeNull();
              
              // If hourly has keys, they must be valid hour strings "00"-"23"
              for (const hourKey of Object.keys(value.hourly)) {
                expect(hourKey).toMatch(/^(0[0-9]|1[0-9]|2[0-3])$/);
                expect(typeof value.hourly[hourKey]).toBe('number');
              }
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('getTimeRecordValue correctly extracts total from V2 format', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 86400 }),
        (seconds) => {
          // V2 format is just a number
          expect(getTimeRecordValue(seconds)).toBe(seconds);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('getTimeRecordValue correctly extracts total from V3 format', () => {
    fc.assert(
      fc.property(
        v3DomainValueArb,
        (v3Value) => {
          // V3 format is { total, hourly }
          expect(getTimeRecordValue(v3Value)).toBe(v3Value.total);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('getTimeRecordValue returns 0 for invalid values', () => {
    expect(getTimeRecordValue(null)).toBe(0);
    expect(getTimeRecordValue(undefined)).toBe(0);
    expect(getTimeRecordValue({})).toBe(0);
    expect(getTimeRecordValue({ hourly: {} })).toBe(0);
    expect(getTimeRecordValue('invalid')).toBe(0);
  });

  test('migration sets version to 3', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.dictionary(
          fc.date({ min: new Date('2024-01-01'), max: new Date('2024-12-31') })
            .map(d => getDateKey(d)),
          v2DayRecordArb
        ),
        async (v2TimeRecords) => {
          // Setup V2 data
          mockStorage.data = {
            version: 2,
            timeRecords: JSON.parse(JSON.stringify(v2TimeRecords))
          };

          // Act: perform V2 → V3 migration
          await migrateV2ToV3();

          // Assert: version should be 3
          const version = await getStorageVersion();
          expect(version).toBe(3);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('migrateIfNeeded skips migration when already at V3', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.dictionary(
          fc.date({ min: new Date('2024-01-01'), max: new Date('2024-12-31') })
            .map(d => getDateKey(d)),
          v3DayRecordArb
        ),
        async (v3TimeRecords) => {
          // Setup V3 data
          mockStorage.data = {
            version: 3,
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {},
            timeRecords: JSON.parse(JSON.stringify(v3TimeRecords))
          };

          // Store original records for comparison
          const originalRecords = JSON.parse(JSON.stringify(v3TimeRecords));

          // Act: check if migration is needed
          const migrated = await migrateIfNeeded();

          // Assert: should not migrate
          expect(migrated).toBe(false);

          // Records should remain unchanged
          const result = await chrome.storage.local.get('timeRecords');
          expect(result.timeRecords).toEqual(originalRecords);
        }
      ),
      { numRuns: 100 }
    );
  });
});
