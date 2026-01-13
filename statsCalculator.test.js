/**
 * Property-Based Tests for Statistics Calculator
 * Feature: time-waste-tracker-v2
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

// Import stats calculator functions after mocking
const {
  calculateDomainPercentages,
  calculateCategoryPercentages,
  calculateCategoryDomainPercentages,
  aggregateTimeRecords,
  getStatsForDateRange,
  getDateKey
} = require('./statsCalculator');

// Reset mock storage before each test
beforeEach(() => {
  mockStorage.data = {};
  jest.clearAllMocks();
});

// ============ Arbitraries ============

// Arbitrary for generating valid domain strings
const validDomainArb = fc.tuple(
  fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), { minLength: 1, maxLength: 10 }),
  fc.constantFrom('.com', '.org', '.net', '.io', '.co')
).map(([name, tld]) => name + tld);

// Arbitrary for generating positive time in seconds (1 second to 24 hours)
const timeSecondsArb = fc.integer({ min: 1, max: 86400 });

// Arbitrary for generating time records { domain: seconds }
const timeRecordArb = fc.dictionary(validDomainArb, timeSecondsArb, { minKeys: 1, maxKeys: 10 });

// Arbitrary for generating categories
const categoryArb = fc.record({
  id: fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'), { minLength: 3, maxLength: 10 }),
  name: fc.string({ minLength: 1, maxLength: 20 }),
  color: fc.hexaString({ minLength: 6, maxLength: 6 }).map(hex => `#${hex}`),
  isDefault: fc.boolean()
});

// Arbitrary for generating category arrays
const categoriesArb = fc.array(categoryArb, { minLength: 1, maxLength: 5 })
  .map(cats => {
    // Ensure unique IDs
    const seen = new Set();
    return cats.filter(c => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  })
  .filter(cats => cats.length > 0);

// ============ Property 4: Percentage Calculation Invariant ============

describe('Feature: time-waste-tracker-v2, Property 4: Percentage Calculation Invariant', () => {
  /**
   * Property 4: Percentage Calculation Invariant
   * For any set of time records, the sum of all domain percentages should equal 100%
   * (within floating-point tolerance), and the sum of all category percentages should equal 100%.
   * Validates: Requirements 6.1, 6.2, 6.3
   */

  test('domain percentages sum to 100% for any non-empty time record', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        async (timeRecord) => {
          const result = calculateDomainPercentages(timeRecord);
          
          // Skip if no domains
          if (result.length === 0) return;
          
          // Sum all percentages
          const totalPercentage = result.reduce((sum, d) => sum + d.percentage, 0);
          
          // Should equal 100% within floating-point tolerance
          expect(totalPercentage).toBeCloseTo(100, 10);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('category percentages sum to 100% when all domains are categorized', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        categoriesArb,
        async (timeRecord, categories) => {
          // Create domain-category mapping (assign all domains to categories)
          const domains = Object.keys(timeRecord);
          const domainCategories = {};
          
          domains.forEach((domain, index) => {
            const categoryIndex = index % categories.length;
            domainCategories[domain] = categories[categoryIndex].id;
          });
          
          const result = calculateCategoryPercentages(timeRecord, domainCategories, categories);
          
          // Skip if no results
          if (result.length === 0) return;
          
          // Sum all percentages
          const totalPercentage = result.reduce((sum, c) => sum + c.percentage, 0);
          
          // Should equal 100% within floating-point tolerance
          expect(totalPercentage).toBeCloseTo(100, 10);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('category domain percentages sum to 100% within a category', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'), { minLength: 3, maxLength: 10 }),
        async (timeRecord, categoryId) => {
          // Assign all domains to the same category
          const domains = Object.keys(timeRecord);
          const domainCategories = {};
          
          domains.forEach(domain => {
            domainCategories[domain] = categoryId;
          });
          
          const result = calculateCategoryDomainPercentages(timeRecord, categoryId, domainCategories);
          
          // Skip if no results
          if (result.length === 0) return;
          
          // Sum all percentages
          const totalPercentage = result.reduce((sum, d) => sum + d.percentage, 0);
          
          // Should equal 100% within floating-point tolerance
          expect(totalPercentage).toBeCloseTo(100, 10);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('each domain percentage equals its time divided by total time', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        async (timeRecord) => {
          const result = calculateDomainPercentages(timeRecord);
          
          // Calculate total time
          const totalSeconds = Object.values(timeRecord).reduce((sum, s) => sum + s, 0);
          
          // Skip if total is 0
          if (totalSeconds === 0) return;
          
          // Verify each percentage
          for (const item of result) {
            const expectedPercentage = (timeRecord[item.domain] / totalSeconds) * 100;
            expect(item.percentage).toBeCloseTo(expectedPercentage, 10);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('seconds values are preserved correctly in domain percentages', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        async (timeRecord) => {
          const result = calculateDomainPercentages(timeRecord);
          
          // Verify each seconds value matches input
          for (const item of result) {
            expect(item.seconds).toBe(timeRecord[item.domain]);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============ Property 8: Date Range Filtering ============

describe('Feature: time-waste-tracker-v2, Property 8: Date Range Filtering', () => {
  /**
   * Property 8: Date Range Filtering
   * For any date range selection, the returned statistics should only include records
   * within that range (inclusive), and records outside the range should be excluded.
   * Validates: Requirements 5.5, 7.2
   */

  // Arbitrary for generating date keys (YYYY-MM-DD format)
  const dateKeyArb = fc.date({
    min: new Date('2024-01-01'),
    max: new Date('2024-12-31')
  }).map(d => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  // Arbitrary for generating time records with dates
  const timeRecordsWithDatesArb = fc.dictionary(
    dateKeyArb,
    fc.dictionary(validDomainArb, timeSecondsArb, { minKeys: 1, maxKeys: 3 }),
    { minKeys: 1, maxKeys: 10 }
  );

  test('records within date range are included', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate date keys directly as strings within 2024
        fc.dictionary(
          fc.integer({ min: 1, max: 12 }).chain(month => 
            fc.integer({ min: 1, max: 28 }).map(day => 
              `2024-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
            )
          ),
          fc.dictionary(validDomainArb, timeSecondsArb, { minKeys: 1, maxKeys: 3 }),
          { minKeys: 1, maxKeys: 10 }
        ),
        async (timeRecords) => {
          // Setup mock storage
          mockStorage.data = { timeRecords };
          
          const dateKeys = Object.keys(timeRecords).sort();
          if (dateKeys.length === 0) return;
          
          // Use first and last dates as range (string comparison works for YYYY-MM-DD)
          const startDateKey = dateKeys[0];
          const endDateKey = dateKeys[dateKeys.length - 1];
          
          // Create Date objects for the function call
          const startDate = new Date(startDateKey + 'T12:00:00');
          const endDate = new Date(endDateKey + 'T12:00:00');
          
          const result = await getStatsForDateRange(startDate, endDate);
          
          // All dates in the range should be included
          for (const dateKey of dateKeys) {
            if (dateKey >= startDateKey && dateKey <= endDateKey) {
              const found = result.records.some(r => r.date === dateKey);
              expect(found).toBe(true);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('records outside date range are excluded', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 28 }), // day in June
        fc.integer({ min: 1, max: 28 }), // day in January
        timeRecordArb,
        async (insideDay, outsideDay, record) => {
          // Use fixed date strings to avoid timezone issues
          const insideDateKey = `2024-06-${String(insideDay).padStart(2, '0')}`;
          const outsideDateKey = `2024-01-${String(outsideDay).padStart(2, '0')}`;
          
          // Setup mock storage with records inside and outside range
          mockStorage.data = {
            timeRecords: {
              [insideDateKey]: record,
              [outsideDateKey]: record
            }
          };
          
          // Query for June only
          const startDate = new Date('2024-06-01T00:00:00');
          const endDate = new Date('2024-06-30T23:59:59');
          
          const result = await getStatsForDateRange(startDate, endDate);
          
          // Inside date should be included
          const insideFound = result.records.some(r => r.date === insideDateKey);
          expect(insideFound).toBe(true);
          
          // Outside date should be excluded
          const outsideFound = result.records.some(r => r.date === outsideDateKey);
          expect(outsideFound).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('date range is inclusive of start and end dates', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        async (record) => {
          const startDateKey = '2024-06-15';
          const endDateKey = '2024-06-20';
          const middleDateKey = '2024-06-17';
          
          // Setup mock storage with records on boundary dates
          mockStorage.data = {
            timeRecords: {
              [startDateKey]: record,
              [endDateKey]: record,
              [middleDateKey]: record
            }
          };
          
          // Create Date objects with explicit time to avoid timezone issues
          const startDate = new Date(startDateKey + 'T12:00:00');
          const endDate = new Date(endDateKey + 'T12:00:00');
          
          const result = await getStatsForDateRange(startDate, endDate);
          
          // All three dates should be included
          expect(result.records.length).toBe(3);
          expect(result.records.some(r => r.date === startDateKey)).toBe(true);
          expect(result.records.some(r => r.date === endDateKey)).toBe(true);
          expect(result.records.some(r => r.date === middleDateKey)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('aggregated record contains sum of all domain times in range', async () => {
    await fc.assert(
      fc.asyncProperty(
        validDomainArb,
        fc.array(timeSecondsArb, { minLength: 2, maxLength: 5 }),
        async (domain, times) => {
          // Create records for consecutive days with the same domain using fixed date strings
          const timeRecords = {};
          const uniqueDateKeys = new Set();
          
          times.forEach((seconds, index) => {
            const day = index + 1;
            const dateKey = `2024-06-${String(day).padStart(2, '0')}`;
            
            // Handle potential duplicate keys by accumulating
            if (timeRecords[dateKey]) {
              timeRecords[dateKey][domain] = (timeRecords[dateKey][domain] || 0) + seconds;
            } else {
              timeRecords[dateKey] = { [domain]: seconds };
            }
            uniqueDateKeys.add(dateKey);
          });
          
          mockStorage.data = { timeRecords };
          
          const startDate = new Date('2024-06-01T00:00:00');
          const endDate = new Date('2024-06-30T23:59:59');
          
          const result = await getStatsForDateRange(startDate, endDate);
          
          // Aggregated time should equal sum of all times
          const expectedTotal = times.reduce((sum, t) => sum + t, 0);
          expect(result.aggregated[domain]).toBe(expectedTotal);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('empty date range returns empty results', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordsWithDatesArb,
        async (timeRecords) => {
          mockStorage.data = { timeRecords };
          
          // Query for a date range with no data (year 2020)
          const startDate = new Date('2020-01-01');
          const endDate = new Date('2020-12-31');
          
          const result = await getStatsForDateRange(startDate, endDate);
          
          // Should return empty records
          expect(result.records.length).toBe(0);
          expect(Object.keys(result.aggregated).length).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============ Property 9: Category Statistics Aggregation ============

describe('Feature: time-waste-tracker-v2, Property 9: Category Statistics Aggregation', () => {
  /**
   * Property 9: Category Statistics Aggregation
   * For any time record and category assignment, the total time for a category
   * should equal the sum of times for all domains assigned to that category.
   * Validates: Requirements 5.3, 5.4
   */

  test('category total equals sum of its domain times', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        categoriesArb,
        async (timeRecord, categories) => {
          // Assign domains to categories
          const domains = Object.keys(timeRecord);
          const domainCategories = {};
          
          domains.forEach((domain, index) => {
            const categoryIndex = index % categories.length;
            domainCategories[domain] = categories[categoryIndex].id;
          });
          
          const result = calculateCategoryPercentages(timeRecord, domainCategories, categories);
          
          // For each category, verify total equals sum of domain times
          for (const catResult of result) {
            // Calculate expected sum for this category
            let expectedSum = 0;
            for (const [domain, seconds] of Object.entries(timeRecord)) {
              if (domainCategories[domain] === catResult.category.id) {
                expectedSum += seconds;
              }
            }
            
            expect(catResult.seconds).toBe(expectedSum);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('category breakdown domains sum equals category total', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'), { minLength: 3, maxLength: 10 }),
        async (timeRecord, categoryId) => {
          // Assign all domains to the same category
          const domains = Object.keys(timeRecord);
          const domainCategories = {};
          
          domains.forEach(domain => {
            domainCategories[domain] = categoryId;
          });
          
          const breakdown = calculateCategoryDomainPercentages(timeRecord, categoryId, domainCategories);
          
          // Sum of breakdown should equal total time record
          const breakdownSum = breakdown.reduce((sum, d) => sum + d.seconds, 0);
          const totalSum = Object.values(timeRecord).reduce((sum, s) => sum + s, 0);
          
          expect(breakdownSum).toBe(totalSum);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('uncategorized domains do not contribute to category totals', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeRecordArb,
        categoriesArb,
        async (timeRecord, categories) => {
          const domains = Object.keys(timeRecord);
          if (domains.length < 2) return; // Need at least 2 domains
          
          // Only categorize half the domains
          const domainCategories = {};
          const halfLength = Math.floor(domains.length / 2);
          
          domains.slice(0, halfLength).forEach((domain, index) => {
            const categoryIndex = index % categories.length;
            domainCategories[domain] = categories[categoryIndex].id;
          });
          
          const result = calculateCategoryPercentages(timeRecord, domainCategories, categories);
          
          // Total of all category seconds should only include categorized domains
          const categoryTotalSeconds = result.reduce((sum, c) => sum + c.seconds, 0);
          
          // Calculate expected sum (only categorized domains)
          let expectedSum = 0;
          for (const domain of domains.slice(0, halfLength)) {
            expectedSum += timeRecord[domain];
          }
          
          expect(categoryTotalSeconds).toBe(expectedSum);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('aggregateTimeRecords correctly sums domain times across days', async () => {
    await fc.assert(
      fc.asyncProperty(
        validDomainArb,
        fc.array(timeSecondsArb, { minLength: 1, maxLength: 5 }),
        async (domain, dailyTimes) => {
          // Create records for multiple days
          const records = dailyTimes.map((seconds, index) => ({
            date: `2024-06-${String(index + 1).padStart(2, '0')}`,
            record: { [domain]: seconds }
          }));
          
          const aggregated = aggregateTimeRecords(records);
          
          // Aggregated time should equal sum of all daily times
          const expectedTotal = dailyTimes.reduce((sum, t) => sum + t, 0);
          expect(aggregated[domain]).toBe(expectedTotal);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('aggregateTimeRecords handles multiple domains correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(validDomainArb, { minLength: 2, maxLength: 5 }),
        fc.array(timeSecondsArb, { minLength: 2, maxLength: 5 }),
        async (domains, times) => {
          const uniqueDomains = [...new Set(domains)];
          if (uniqueDomains.length < 2) return;
          
          // Create records where each domain appears in multiple days
          const records = times.map((baseTime, dayIndex) => {
            const dayRecord = {};
            uniqueDomains.forEach((domain, domainIndex) => {
              dayRecord[domain] = baseTime + domainIndex;
            });
            return {
              date: `2024-06-${String(dayIndex + 1).padStart(2, '0')}`,
              record: dayRecord
            };
          });
          
          const aggregated = aggregateTimeRecords(records);
          
          // Verify each domain's total
          for (let domainIndex = 0; domainIndex < uniqueDomains.length; domainIndex++) {
            const domain = uniqueDomains[domainIndex];
            const expectedTotal = times.reduce((sum, baseTime) => sum + baseTime + domainIndex, 0);
            expect(aggregated[domain]).toBe(expectedTotal);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
