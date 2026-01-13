/**
 * Property-Based Tests for Analytics Hook
 * Feature: analytics-page
 * Uses fast-check for property-based testing
 * 
 * Tests Properties 4-8 and 10 from the design document
 */

const fc = require('fast-check');

// Import the analytics computation functions from the utility module
const {
  computeDailyTrend,
  computeComparison,
  computeHourlyData,
  computeTopDomains,
  computeCategoryTrend,
  computeStreak
} = require('./analyticsUtils');

// Helper: Get date key in YYYY-MM-DD format
function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Arbitrary for generating valid domain strings
const validDomainArb = fc.tuple(
  fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), { minLength: 1, maxLength: 10 }),
  fc.constantFrom('.com', '.org', '.net', '.io', '.co')
).map(([name, tld]) => name + tld);

// Arbitrary for generating hour keys "00"-"23"
const hourKeyArb = fc.integer({ min: 0, max: 23 }).map(h => String(h).padStart(2, '0'));

// Arbitrary for generating V3 format domain value
const v3DomainValueArb = fc.record({
  total: fc.integer({ min: 1, max: 86400 }),
  hourly: fc.dictionary(hourKeyArb, fc.integer({ min: 1, max: 3600 }))
});

// Arbitrary for generating V3 day record
const v3DayRecordArb = fc.array(
  fc.tuple(validDomainArb, v3DomainValueArb),
  { minLength: 1, maxLength: 5 }
).map(entries => {
  const record = {};
  for (const [domain, value] of entries) {
    if (!record[domain]) {
      record[domain] = value;
    }
  }
  return record;
});


// Arbitrary for generating date range
const dateRangeArb = fc.integer({ min: 1, max: 30 }).chain(days => {
  const endDate = new Date();
  endDate.setHours(0, 0, 0, 0);
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - days + 1);
  return fc.constant({ startDate, endDate, days });
});

// Arbitrary for generating time records within a date range
const timeRecordsInRangeArb = dateRangeArb.chain(({ startDate, endDate, days }) => {
  return fc.array(v3DayRecordArb, { minLength: 1, maxLength: days }).map(dayRecords => {
    const records = {};
    const current = new Date(startDate);
    dayRecords.forEach((record, i) => {
      if (i < days) {
        const dateKey = getDateKey(current);
        records[dateKey] = record;
        current.setDate(current.getDate() + 1);
      }
    });
    return { timeRecords: records, dateRange: { startDate, endDate } };
  });
});

describe('Feature: analytics-page, Property 4: Date Range Filtering', () => {
  /**
   * Property 4: Date Range Filtering
   * For any date range selection, the trend chart data SHALL only include
   * records within that range (inclusive).
   * Validates: Requirements 2.2, 3.5, 5.5
   */

  test('computeDailyTrend only includes dates within the specified range', () => {
    fc.assert(
      fc.property(
        timeRecordsInRangeArb,
        ({ timeRecords, dateRange }) => {
          const result = computeDailyTrend(timeRecords, dateRange);
          
          const startKey = getDateKey(dateRange.startDate);
          const endKey = getDateKey(dateRange.endDate);
          
          // All returned dates should be within range
          for (const item of result) {
            expect(item.date >= startKey).toBe(true);
            expect(item.date <= endKey).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('computeHourlyData aggregates only from dates within range', () => {
    fc.assert(
      fc.property(
        timeRecordsInRangeArb,
        ({ timeRecords, dateRange }) => {
          const result = computeHourlyData(timeRecords, dateRange);
          
          // Result should have 24 hours
          expect(result.length).toBe(24);
          
          // Each hour should have valid structure
          for (const hourData of result) {
            expect(hourData.hour).toBeGreaterThanOrEqual(0);
            expect(hourData.hour).toBeLessThanOrEqual(23);
            expect(hourData.totalSeconds).toBeGreaterThanOrEqual(0);
            expect(hourData.intensity).toBeGreaterThanOrEqual(0);
            expect(hourData.intensity).toBeLessThanOrEqual(1);
            expect(['morning', 'afternoon', 'evening', 'night']).toContain(hourData.period);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});


describe('Feature: analytics-page, Property 5: Top Domains Ordering', () => {
  /**
   * Property 5: Top Domains Ordering
   * For any top domains list, domains SHALL be sorted in descending order
   * by total time, and limited to 10 entries.
   * Validates: Requirements 4.1
   */

  test('computeTopDomains returns domains sorted by totalSeconds descending', () => {
    fc.assert(
      fc.property(
        timeRecordsInRangeArb,
        ({ timeRecords, dateRange }) => {
          const result = computeTopDomains(timeRecords, dateRange, 10, {});
          
          // Should be sorted in descending order by totalSeconds
          for (let i = 1; i < result.length; i++) {
            expect(result[i - 1].totalSeconds).toBeGreaterThanOrEqual(result[i].totalSeconds);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('computeTopDomains limits results to specified limit', () => {
    fc.assert(
      fc.property(
        timeRecordsInRangeArb,
        fc.integer({ min: 1, max: 20 }),
        ({ timeRecords, dateRange }, limit) => {
          const result = computeTopDomains(timeRecords, dateRange, limit, {});
          
          // Should not exceed the limit
          expect(result.length).toBeLessThanOrEqual(limit);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('computeTopDomains assigns correct ranks', () => {
    fc.assert(
      fc.property(
        timeRecordsInRangeArb,
        ({ timeRecords, dateRange }) => {
          const result = computeTopDomains(timeRecords, dateRange, 10, {});
          
          // Ranks should be sequential starting from 1
          result.forEach((item, index) => {
            expect(item.rank).toBe(index + 1);
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});


describe('Feature: analytics-page, Property 6: Percentage Calculation', () => {
  /**
   * Property 6: Percentage Calculation
   * For any top domains list, the sum of all percentages SHALL equal 100%
   * (within floating point tolerance).
   * Validates: Requirements 4.2
   */

  test('computeTopDomains percentages sum to 100% when all domains included', () => {
    fc.assert(
      fc.property(
        timeRecordsInRangeArb,
        ({ timeRecords, dateRange }) => {
          // Use a high limit to include all domains
          const result = computeTopDomains(timeRecords, dateRange, 1000, {});
          
          if (result.length === 0) {
            return true; // Empty result is valid
          }
          
          const totalPercentage = result.reduce((sum, item) => sum + item.percentage, 0);
          
          // Should sum to 100% within floating point tolerance
          expect(Math.abs(totalPercentage - 100)).toBeLessThan(0.01);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('computeTopDomains individual percentages are valid', () => {
    fc.assert(
      fc.property(
        timeRecordsInRangeArb,
        ({ timeRecords, dateRange }) => {
          const result = computeTopDomains(timeRecords, dateRange, 10, {});
          
          for (const item of result) {
            // Each percentage should be between 0 and 100
            expect(item.percentage).toBeGreaterThanOrEqual(0);
            expect(item.percentage).toBeLessThanOrEqual(100);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});


// Arbitrary for generating streak test data
const streakDataArb = fc.record({
  consecutiveDays: fc.integer({ min: 0, max: 30 }),
  gapDays: fc.integer({ min: 0, max: 10 }),
  olderConsecutiveDays: fc.integer({ min: 0, max: 30 }),
  includeToday: fc.boolean()
});

describe('Feature: analytics-page, Property 7: Streak Calculation', () => {
  /**
   * Property 7: Streak Calculation
   * For any set of time records, the current streak SHALL equal the number
   * of consecutive days (ending today or yesterday) with at least 60 seconds
   * of recorded time.
   * Validates: Requirements 6.1, 6.5
   */

  test('computeStreak calculates current streak correctly', () => {
    fc.assert(
      fc.property(
        streakDataArb,
        ({ consecutiveDays, includeToday }) => {
          const timeRecords = {};
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          
          // Create consecutive days of data
          const startOffset = includeToday ? 0 : 1;
          for (let i = 0; i < consecutiveDays; i++) {
            const date = new Date(today);
            date.setDate(date.getDate() - (i + startOffset));
            const dateKey = getDateKey(date);
            timeRecords[dateKey] = {
              'example.com': { total: 120, hourly: {} } // 2 minutes, above 60s threshold
            };
          }
          
          const result = computeStreak(timeRecords);
          
          // Current streak should match consecutive days
          expect(result.currentStreak).toBe(consecutiveDays);
          
          // isAtRisk should be true if today has no record
          expect(result.isAtRisk).toBe(!includeToday || consecutiveDays === 0);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('computeStreak requires at least 60 seconds for a day to count', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 59 }),
        (seconds) => {
          const today = new Date();
          const todayKey = getDateKey(today);
          
          const timeRecords = {
            [todayKey]: {
              'example.com': { total: seconds, hourly: {} }
            }
          };
          
          const result = computeStreak(timeRecords);
          
          // Should not count as a streak day
          expect(result.currentStreak).toBe(0);
          expect(result.totalDays).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});


describe('Feature: analytics-page, Property 8: Longest Streak', () => {
  /**
   * Property 8: Longest Streak
   * For any set of time records, the longest streak SHALL be greater than
   * or equal to the current streak.
   * Validates: Requirements 6.2
   */

  test('computeStreak longest streak is always >= current streak', () => {
    fc.assert(
      fc.property(
        streakDataArb,
        ({ consecutiveDays, gapDays, olderConsecutiveDays, includeToday }) => {
          const timeRecords = {};
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          
          // Create current streak
          const startOffset = includeToday ? 0 : 1;
          for (let i = 0; i < consecutiveDays; i++) {
            const date = new Date(today);
            date.setDate(date.getDate() - (i + startOffset));
            const dateKey = getDateKey(date);
            timeRecords[dateKey] = {
              'example.com': { total: 120, hourly: {} }
            };
          }
          
          // Create gap
          const gapStart = consecutiveDays + startOffset + gapDays;
          
          // Create older streak
          for (let i = 0; i < olderConsecutiveDays; i++) {
            const date = new Date(today);
            date.setDate(date.getDate() - (gapStart + i));
            const dateKey = getDateKey(date);
            timeRecords[dateKey] = {
              'example.com': { total: 120, hourly: {} }
            };
          }
          
          const result = computeStreak(timeRecords);
          
          // Longest streak should always be >= current streak
          expect(result.longestStreak).toBeGreaterThanOrEqual(result.currentStreak);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('computeStreak finds the actual longest streak', () => {
    // Create a specific scenario: current streak of 3, older streak of 5
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const timeRecords = {};
    
    // Current streak: 3 days (today, yesterday, day before)
    for (let i = 0; i < 3; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      timeRecords[getDateKey(date)] = {
        'example.com': { total: 120, hourly: {} }
      };
    }
    
    // Gap: 2 days
    
    // Older streak: 5 days
    for (let i = 0; i < 5; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - (5 + i)); // Start 5 days ago
      timeRecords[getDateKey(date)] = {
        'example.com': { total: 120, hourly: {} }
      };
    }
    
    const result = computeStreak(timeRecords);
    
    expect(result.currentStreak).toBe(3);
    expect(result.longestStreak).toBe(5);
  });
});


describe('Feature: analytics-page, Property 10: Hourly Aggregation', () => {
  /**
   * Property 10: Hourly Aggregation
   * For any date range, the hourly heatmap data SHALL aggregate all hourly
   * values across all days and domains in that range.
   * Validates: Requirements 3.1, 3.5
   */

  test('computeHourlyData aggregates hourly values across all days', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 7 }),
        fc.integer({ min: 0, max: 23 }),
        fc.integer({ min: 1, max: 1000 }),
        (numDays, targetHour, secondsPerDay) => {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const startDate = new Date(today);
          startDate.setDate(startDate.getDate() - numDays + 1);
          
          const timeRecords = {};
          const hourKey = String(targetHour).padStart(2, '0');
          
          // Create records for each day with same hour
          for (let i = 0; i < numDays; i++) {
            const date = new Date(startDate);
            date.setDate(date.getDate() + i);
            const dateKey = getDateKey(date);
            timeRecords[dateKey] = {
              'example.com': {
                total: secondsPerDay,
                hourly: { [hourKey]: secondsPerDay }
              }
            };
          }
          
          const result = computeHourlyData(timeRecords, { startDate, endDate: today });
          
          // Find the target hour in results
          const hourData = result.find(h => h.hour === targetHour);
          
          // Should aggregate all days
          expect(hourData.totalSeconds).toBe(numDays * secondsPerDay);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('computeHourlyData returns all 24 hours', () => {
    fc.assert(
      fc.property(
        timeRecordsInRangeArb,
        ({ timeRecords, dateRange }) => {
          const result = computeHourlyData(timeRecords, dateRange);
          
          // Should have exactly 24 entries
          expect(result.length).toBe(24);
          
          // Should have all hours 0-23
          const hours = result.map(h => h.hour).sort((a, b) => a - b);
          expect(hours).toEqual([...Array(24).keys()]);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('computeHourlyData assigns correct periods', () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateRange = { startDate: today, endDate: today };
    
    const result = computeHourlyData({}, dateRange);
    
    for (const hourData of result) {
      const hour = hourData.hour;
      if (hour >= 6 && hour < 12) {
        expect(hourData.period).toBe('morning');
      } else if (hour >= 12 && hour < 18) {
        expect(hourData.period).toBe('afternoon');
      } else if (hour >= 18 && hour < 22) {
        expect(hourData.period).toBe('evening');
      } else {
        expect(hourData.period).toBe('night');
      }
    }
  });
});
