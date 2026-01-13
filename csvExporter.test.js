/**
 * Property-Based Tests for CSV Exporter
 * Feature: time-waste-tracker-v2, Property 6: CSV Export Format
 * Uses fast-check for property-based testing
 * 
 * Validates: Requirements 7.3, 7.4, 7.5, 7.6
 */

const fc = require('fast-check');
const {
  UTF8_BOM,
  CSV_HEADERS,
  formatTimeForCSV,
  escapeCSVField,
  getDateKey,
  generateCSV,
  generateFilename
} = require('./csvExporter');

// ============ Arbitraries ============

// Arbitrary for generating valid domain strings
const validDomainArb = fc.tuple(
  fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), { minLength: 1, maxLength: 10 }),
  fc.constantFrom('.com', '.org', '.net', '.io', '.co')
).map(([name, tld]) => name + tld);

// Arbitrary for generating positive time in seconds (1 second to 24 hours)
const timeSecondsArb = fc.integer({ min: 1, max: 86400 });

// Arbitrary for generating date keys (YYYY-MM-DD format)
const dateKeyArb = fc.integer({ min: 1, max: 12 }).chain(month =>
  fc.integer({ min: 1, max: 28 }).map(day =>
    `2024-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  )
);

// Arbitrary for generating categories
const categoryArb = fc.record({
  id: fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'), { minLength: 3, maxLength: 10 }),
  name: fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz中文測試'), { minLength: 1, maxLength: 10 }),
  color: fc.hexaString({ minLength: 6, maxLength: 6 }).map(hex => `#${hex}`),
  isDefault: fc.boolean()
});

// Arbitrary for generating category arrays with unique IDs
const categoriesArb = fc.array(categoryArb, { minLength: 1, maxLength: 5 })
  .map(cats => {
    const seen = new Set();
    return cats.filter(c => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  })
  .filter(cats => cats.length > 0);

// Arbitrary for generating time records { date: { domain: seconds } }
const timeRecordsArb = fc.dictionary(
  dateKeyArb,
  fc.dictionary(validDomainArb, timeSecondsArb, { minKeys: 1, maxKeys: 5 }),
  { minKeys: 1, maxKeys: 10 }
);

// Arbitrary for generating complete export data
const exportDataArb = fc.tuple(
  timeRecordsArb,
  categoriesArb
).map(([timeRecords, categories]) => {
  // Create domain-category mapping
  const allDomains = new Set();
  for (const dayRecord of Object.values(timeRecords)) {
    for (const domain of Object.keys(dayRecord)) {
      allDomains.add(domain);
    }
  }
  
  const domainCategories = {};
  const domainsArray = [...allDomains];
  domainsArray.forEach((domain, index) => {
    domainCategories[domain] = categories[index % categories.length].id;
  });
  
  return {
    timeRecords,
    domainCategories,
    categories
  };
});

// ============ Property 6: CSV Export Format ============

describe('Feature: time-waste-tracker-v2, Property 6: CSV Export Format', () => {
  /**
   * Property 6: CSV Export Format
   * For any date range with time records, the generated CSV should contain:
   * - A UTF-8 BOM
   * - A header row
   * - One data row per domain-date combination with all required columns
   * 
   * Validates: Requirements 7.3, 7.4, 7.5, 7.6
   */

  test('CSV starts with UTF-8 BOM for Excel compatibility', async () => {
    await fc.assert(
      fc.asyncProperty(
        exportDataArb,
        async (data) => {
          const startDate = new Date('2024-01-01');
          const endDate = new Date('2024-12-31');
          
          const csv = generateCSV(data, startDate, endDate);
          
          // CSV should start with UTF-8 BOM
          expect(csv.startsWith(UTF8_BOM)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('CSV contains header row with all required columns', async () => {
    await fc.assert(
      fc.asyncProperty(
        exportDataArb,
        async (data) => {
          const startDate = new Date('2024-01-01');
          const endDate = new Date('2024-12-31');
          
          const csv = generateCSV(data, startDate, endDate);
          
          // Remove BOM and get first line (header)
          const lines = csv.substring(UTF8_BOM.length).split('\n');
          const headerLine = lines[0];
          
          // Header should contain all required columns
          expect(headerLine).toBe(CSV_HEADERS.join(','));
        }
      ),
      { numRuns: 100 }
    );
  });

  test('CSV contains one data row per domain-date combination', async () => {
    await fc.assert(
      fc.asyncProperty(
        exportDataArb,
        async (data) => {
          const startDate = new Date('2024-01-01');
          const endDate = new Date('2024-12-31');
          
          const csv = generateCSV(data, startDate, endDate);
          
          // Count expected rows
          let expectedDataRows = 0;
          const startKey = getDateKey(startDate);
          const endKey = getDateKey(endDate);
          
          for (const [dateKey, dayRecord] of Object.entries(data.timeRecords)) {
            if (dateKey >= startKey && dateKey <= endKey) {
              expectedDataRows += Object.keys(dayRecord).length;
            }
          }
          
          // Remove BOM and count lines (subtract 1 for header)
          const lines = csv.substring(UTF8_BOM.length).split('\n').filter(line => line.length > 0);
          const actualDataRows = lines.length - 1; // Subtract header row
          
          expect(actualDataRows).toBe(expectedDataRows);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('each data row contains exactly 5 columns', async () => {
    await fc.assert(
      fc.asyncProperty(
        exportDataArb,
        async (data) => {
          const startDate = new Date('2024-01-01');
          const endDate = new Date('2024-12-31');
          
          const csv = generateCSV(data, startDate, endDate);
          
          // Remove BOM and get all lines
          const lines = csv.substring(UTF8_BOM.length).split('\n').filter(line => line.length > 0);
          
          // Each line should have exactly 5 columns
          for (const line of lines) {
            // Simple comma count (works for non-escaped fields)
            const columns = line.split(',');
            expect(columns.length).toBe(5);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('data rows contain valid date, domain, category, seconds, and formatted time', async () => {
    await fc.assert(
      fc.asyncProperty(
        exportDataArb,
        async (data) => {
          const startDate = new Date('2024-01-01');
          const endDate = new Date('2024-12-31');
          
          const csv = generateCSV(data, startDate, endDate);
          
          // Remove BOM and skip header
          const lines = csv.substring(UTF8_BOM.length).split('\n').filter(line => line.length > 0);
          const dataLines = lines.slice(1);
          
          for (const line of dataLines) {
            const columns = line.split(',');
            const [date, domain, category, seconds, formattedTime] = columns;
            
            // Date should be in YYYY-MM-DD format
            expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            
            // Domain should not be empty
            expect(domain.length).toBeGreaterThan(0);
            
            // Category should not be empty
            expect(category.length).toBeGreaterThan(0);
            
            // Seconds should be a valid number
            expect(parseInt(seconds, 10)).toBeGreaterThanOrEqual(0);
            
            // Formatted time should contain time units
            expect(formattedTime).toMatch(/\d+[hms]/);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('filename follows correct format: time-tracker-{start}-to-{end}.csv', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.date({ min: new Date('2024-01-01'), max: new Date('2024-06-30') }),
        fc.date({ min: new Date('2024-07-01'), max: new Date('2024-12-31') }),
        async (startDate, endDate) => {
          const filename = generateFilename(startDate, endDate);
          
          // Filename should match pattern
          expect(filename).toMatch(/^time-tracker-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv$/);
          
          // Should contain correct dates
          const startKey = getDateKey(startDate);
          const endKey = getDateKey(endDate);
          expect(filename).toBe(`time-tracker-${startKey}-to-${endKey}.csv`);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('date range filtering only includes records within range', async () => {
    await fc.assert(
      fc.asyncProperty(
        exportDataArb,
        async (data) => {
          // Use a narrow date range (June 2024 only)
          const startDate = new Date('2024-06-01');
          const endDate = new Date('2024-06-30');
          
          const csv = generateCSV(data, startDate, endDate);
          
          // Remove BOM and skip header
          const lines = csv.substring(UTF8_BOM.length).split('\n').filter(line => line.length > 0);
          const dataLines = lines.slice(1);
          
          // All dates in CSV should be within range
          for (const line of dataLines) {
            const [date] = line.split(',');
            expect(date >= '2024-06-01').toBe(true);
            expect(date <= '2024-06-30').toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('formatTimeForCSV produces valid time strings', async () => {
    await fc.assert(
      fc.asyncProperty(
        timeSecondsArb,
        async (seconds) => {
          const formatted = formatTimeForCSV(seconds);
          
          // Should contain at least one time unit
          expect(formatted).toMatch(/\d+[hms]/);
          
          // Should not have negative values
          expect(formatted).not.toMatch(/-/);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('escapeCSVField handles special characters correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 0, maxLength: 50 }),
        async (value) => {
          const escaped = escapeCSVField(value);
          
          // If original contains comma, quote, or newline, result should be quoted
          if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')) {
            expect(escaped.startsWith('"')).toBe(true);
            expect(escaped.endsWith('"')).toBe(true);
          }
          
          // Result should never contain unescaped quotes in the middle
          if (escaped.startsWith('"') && escaped.endsWith('"')) {
            const inner = escaped.slice(1, -1);
            // All quotes in the middle should be doubled
            expect(inner.includes('"') ? inner.includes('""') : true).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('empty time records produce CSV with only header', async () => {
    const data = {
      timeRecords: {},
      domainCategories: {},
      categories: [{ id: 'test', name: 'Test', color: '#000000', isDefault: false }]
    };
    
    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-12-31');
    
    const csv = generateCSV(data, startDate, endDate);
    
    // Should have BOM + header only
    const lines = csv.substring(UTF8_BOM.length).split('\n').filter(line => line.length > 0);
    expect(lines.length).toBe(1);
    expect(lines[0]).toBe(CSV_HEADERS.join(','));
  });
});
