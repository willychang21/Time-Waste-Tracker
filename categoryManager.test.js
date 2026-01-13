/**
 * Property-Based Tests for Category Manager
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

// Import category manager functions after mocking
const {
  MAX_CATEGORIES,
  getDefaultCategories,
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory,
  getDomainCategories,
  assignDomainToCategory,
  getDomainCategory,
  getDomainsInCategory,
  removeDomainFromCategory
} = require('./categoryManager');

// Get default categories for tests
const DEFAULT_CATEGORIES = getDefaultCategories();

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

// Arbitrary for generating category names
const categoryNameArb = fc.stringOf(
  fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789中文測試'),
  { minLength: 1, maxLength: 20 }
).filter(s => s.trim().length > 0);

// Arbitrary for generating hex colors
const colorArb = fc.hexaString({ minLength: 6, maxLength: 6 }).map(hex => `#${hex}`);

// Arbitrary for generating category IDs
const categoryIdArb = fc.constantFrom('waste', 'focus');

describe('Feature: time-waste-tracker-v2, Property 2: Domain-Category Assignment Uniqueness', () => {
  /**
   * Property 2: Domain-Category Assignment Uniqueness
   * For any domain, it can be assigned to at most one category at a time.
   * Assigning a domain to a new category should remove it from any previous category.
   * Validates: Requirements 2.5, 2.6
   */
  test('assigning a domain to a new category removes it from the previous category', async () => {
    await fc.assert(
      fc.asyncProperty(
        validDomainArb,
        async (domain) => {
          // Setup: initialize with default categories
          mockStorage.data = {
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {}
          };
          
          // Assign domain to first category (waste)
          await assignDomainToCategory(domain, 'waste');
          
          // Verify domain is in waste category
          let domainCat = await getDomainCategory(domain);
          expect(domainCat.id).toBe('waste');
          
          let wastedomains = await getDomainsInCategory('waste');
          expect(wastedomains).toContain(domain);
          
          // Assign domain to second category (focus)
          await assignDomainToCategory(domain, 'focus');
          
          // Verify domain is now in focus category
          domainCat = await getDomainCategory(domain);
          expect(domainCat.id).toBe('focus');
          
          // Verify domain is no longer in waste category
          wastedomains = await getDomainsInCategory('waste');
          expect(wastedomains).not.toContain(domain);
          
          // Verify domain is in focus category
          const focusDomains = await getDomainsInCategory('focus');
          expect(focusDomains).toContain(domain);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('a domain can only belong to one category at a time', async () => {
    await fc.assert(
      fc.asyncProperty(
        validDomainArb,
        fc.array(categoryIdArb, { minLength: 1, maxLength: 5 }),
        async (domain, categorySequence) => {
          // Setup: initialize with default categories
          mockStorage.data = {
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {}
          };
          
          // Assign domain to each category in sequence
          for (const categoryId of categorySequence) {
            await assignDomainToCategory(domain, categoryId);
          }
          
          // After all assignments, domain should only be in the last category
          const lastCategoryId = categorySequence[categorySequence.length - 1];
          const domainCat = await getDomainCategory(domain);
          expect(domainCat.id).toBe(lastCategoryId);
          
          // Count how many categories contain this domain
          let categoryCount = 0;
          for (const cat of DEFAULT_CATEGORIES) {
            const domains = await getDomainsInCategory(cat.id);
            if (domains.includes(domain)) {
              categoryCount++;
            }
          }
          
          // Domain should be in exactly one category
          expect(categoryCount).toBe(1);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('multiple domains can be assigned to different categories independently', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(validDomainArb, { minLength: 2, maxLength: 5 }),
        async (domains) => {
          // Setup: initialize with default categories
          mockStorage.data = {
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {}
          };
          
          // Make domains unique
          const uniqueDomains = [...new Set(domains)];
          if (uniqueDomains.length < 2) return; // Skip if not enough unique domains
          
          // Assign first half to waste, second half to focus
          const midpoint = Math.floor(uniqueDomains.length / 2);
          
          for (let i = 0; i < uniqueDomains.length; i++) {
            const categoryId = i < midpoint ? 'waste' : 'focus';
            await assignDomainToCategory(uniqueDomains[i], categoryId);
          }
          
          // Verify each domain is in exactly one category
          for (let i = 0; i < uniqueDomains.length; i++) {
            const expectedCategoryId = i < midpoint ? 'waste' : 'focus';
            const domainCat = await getDomainCategory(uniqueDomains[i]);
            expect(domainCat.id).toBe(expectedCategoryId);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});


describe('Feature: time-waste-tracker-v2, Property 3: Category CRUD Operations', () => {
  /**
   * Property 3: Category CRUD Operations
   * For any category creation, the category list should increase by one and contain the new category.
   * For any category deletion, the category should be removed and all domains previously in that
   * category should become uncategorized.
   * Validates: Requirements 2.2, 2.3, 2.4
   */
  test('adding a category increases list length by one and list contains the new category', async () => {
    await fc.assert(
      fc.asyncProperty(
        categoryNameArb,
        colorArb,
        async (name, color) => {
          // Setup: initialize with default categories
          mockStorage.data = {
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {}
          };
          
          const initialCategories = await getCategories();
          const initialLength = initialCategories.length;
          
          // Ensure name is unique
          const uniqueName = `${name}_${Date.now()}`;
          
          // Act: add new category
          const newCategory = await addCategory(uniqueName, color);
          
          // Assert
          const finalCategories = await getCategories();
          expect(finalCategories.length).toBe(initialLength + 1);
          expect(finalCategories.some(c => c.id === newCategory.id)).toBe(true);
          expect(finalCategories.some(c => c.name === uniqueName)).toBe(true);
          expect(newCategory.name).toBe(uniqueName);
          expect(newCategory.color).toBe(color);
          expect(newCategory.isDefault).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('deleting a non-default category removes it and unassigns all its domains', async () => {
    await fc.assert(
      fc.asyncProperty(
        categoryNameArb,
        colorArb,
        fc.array(validDomainArb, { minLength: 1, maxLength: 5 }),
        async (name, color, domains) => {
          // Setup: initialize with default categories
          mockStorage.data = {
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {}
          };
          
          // Create a new category
          const uniqueName = `${name}_${Date.now()}`;
          const newCategory = await addCategory(uniqueName, color);
          
          // Assign domains to the new category
          const uniqueDomains = [...new Set(domains)];
          for (const domain of uniqueDomains) {
            await assignDomainToCategory(domain, newCategory.id);
          }
          
          // Verify domains are assigned
          const domainsInCategory = await getDomainsInCategory(newCategory.id);
          expect(domainsInCategory.length).toBe(uniqueDomains.length);
          
          const categoriesBeforeDelete = await getCategories();
          const lengthBeforeDelete = categoriesBeforeDelete.length;
          
          // Act: delete the category
          await deleteCategory(newCategory.id);
          
          // Assert: category is removed
          const categoriesAfterDelete = await getCategories();
          expect(categoriesAfterDelete.length).toBe(lengthBeforeDelete - 1);
          expect(categoriesAfterDelete.some(c => c.id === newCategory.id)).toBe(false);
          
          // Assert: domains are unassigned
          for (const domain of uniqueDomains) {
            const domainCat = await getDomainCategory(domain);
            expect(domainCat).toBeNull();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('updating a category preserves its id and updates specified fields', async () => {
    await fc.assert(
      fc.asyncProperty(
        categoryNameArb,
        colorArb,
        categoryNameArb,
        colorArb,
        async (initialName, initialColor, newName, newColor) => {
          // Setup: initialize with default categories
          mockStorage.data = {
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {}
          };
          
          // Create a new category
          const uniqueInitialName = `${initialName}_${Date.now()}`;
          const newCategory = await addCategory(uniqueInitialName, initialColor);
          const categoryId = newCategory.id;
          
          // Update with unique new name
          const uniqueNewName = `${newName}_updated_${Date.now()}`;
          await updateCategory(categoryId, { name: uniqueNewName, color: newColor });
          
          // Assert: category is updated
          const categories = await getCategories();
          const updatedCategory = categories.find(c => c.id === categoryId);
          
          expect(updatedCategory).toBeDefined();
          expect(updatedCategory.id).toBe(categoryId);
          expect(updatedCategory.name).toBe(uniqueNewName);
          expect(updatedCategory.color).toBe(newColor);
          expect(updatedCategory.isDefault).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('deleting a default category throws an error', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('waste', 'focus'),
        async (defaultCategoryId) => {
          // Setup: initialize with default categories
          mockStorage.data = {
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {}
          };
          
          // Act & Assert: attempting to delete default category should throw
          await expect(deleteCategory(defaultCategoryId)).rejects.toThrow('無法刪除預設類別');
          
          // Verify category still exists
          const categories = await getCategories();
          expect(categories.some(c => c.id === defaultCategoryId)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  test('adding a category with duplicate name throws an error', async () => {
    await fc.assert(
      fc.asyncProperty(
        categoryNameArb,
        colorArb,
        colorArb,
        async (name, color1, color2) => {
          // Setup: initialize with default categories
          mockStorage.data = {
            categories: [...DEFAULT_CATEGORIES],
            domainCategories: {}
          };
          
          // Create first category
          const uniqueName = `${name}_${Date.now()}`;
          await addCategory(uniqueName, color1);
          
          // Act & Assert: adding category with same name should throw
          await expect(addCategory(uniqueName, color2)).rejects.toThrow('類別名稱已存在');
        }
      ),
      { numRuns: 100 }
    );
  });
});
