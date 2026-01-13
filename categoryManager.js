/**
 * Category Manager - Manages category CRUD operations and domain-category mappings
 * Feature: time-waste-tracker-v2
 */

// ============ Default Categories ============
// Note: DEFAULT_CATEGORIES is defined in storage.js, using same values here but avoiding duplicate declaration

/**
 * Max Categories Limit
 */
const MAX_CATEGORIES = 10;

/**
 * Get default categories (avoid duplicate declaration)
 */
function getDefaultCategories() {
  return [
    { id: 'waste', name: 'Waste Time', color: '#e74c3c', isDefault: true },
    { id: 'focus', name: 'Focus Time', color: '#27ae60', isDefault: true },
    { id: 'uncategorized', name: 'Uncategorized', color: '#95a5a6', isDefault: true }
  ];
}

// ============ Category CRUD Operations ============

/**
 * Get all categories
 * @returns {Promise<Category[]>}
 */
async function getCategories() {
  const result = await chrome.storage.local.get('categories');
  if (!result.categories || result.categories.length === 0) {
    // Initialize default categories
    const defaultCats = getDefaultCategories();
    await chrome.storage.local.set({ categories: defaultCats });
    return [...defaultCats];
  }
  return result.categories;
}

/**
 * Add Category
 * @param {string} name - Category Name
 * @param {string} color - Color Code (hex)
 * @returns {Promise<Category>} Newly created category
 * @throws {Error} If name duplicate or limit reached
 */
async function addCategory(name, color) {
  const categories = await getCategories();
  
  // Check category limit
  if (categories.length >= MAX_CATEGORIES) {
    throw new Error('Category limit reached');
  }
  
  // Check for duplicate name
  const trimmedName = name.trim();
  if (categories.some(c => c.name === trimmedName)) {
    throw new Error('Category name already exists');
  }
  
  // Create new category
  const newCategory = {
    id: `cat_${Date.now()}`,
    name: trimmedName,
    color: color,
    isDefault: false
  };
  
  categories.push(newCategory);
  await chrome.storage.local.set({ categories });
  
  return newCategory;
}

/**
 * Update Category
 * @param {string} id - Category ID
 * @param {Partial<Category>} updates - Fields to update
 * @returns {Promise<void>}
 * @throws {Error} If category not found or name duplicate
 */
async function updateCategory(id, updates) {
  const categories = await getCategories();
  const index = categories.findIndex(c => c.id === id);
  
  if (index === -1) {
    throw new Error('Category not found');
  }
  
  // Check if name duplicates with other categories
  if (updates.name) {
    const trimmedName = updates.name.trim();
    const duplicate = categories.find(c => c.name === trimmedName && c.id !== id);
    if (duplicate) {
      throw new Error('Category name already exists');
    }
    updates.name = trimmedName;
  }
  
  // Do not allow modifying isDefault property
  delete updates.isDefault;
  delete updates.id;
  
  categories[index] = { ...categories[index], ...updates };
  await chrome.storage.local.set({ categories });
}

/**
 * Delete Category (also clears domain assignments for this category)
 * @param {string} id - 類別 ID
 * @returns {Promise<void>}
 * @throws {Error} 如果嘗試刪除預設類別
 */
async function deleteCategory(id) {
  const categories = await getCategories();
  const category = categories.find(c => c.id === id);
  
  if (!category) {
    throw new Error('類別不存在');
  }
  
  if (category.isDefault) {
    throw new Error('無法刪除預設類別');
  }
  
  // 移除類別
  const filteredCategories = categories.filter(c => c.id !== id);
  
  // 清除該類別下的所有網域分配
  const domainCategories = await getDomainCategories();
  const updatedDomainCategories = {};
  for (const [domain, categoryId] of Object.entries(domainCategories)) {
    if (categoryId !== id) {
      updatedDomainCategories[domain] = categoryId;
    }
  }
  
  await chrome.storage.local.set({ 
    categories: filteredCategories,
    domainCategories: updatedDomainCategories
  });
}

// ============ 網域-類別映射操作 ============

/**
 * 取得所有網域-類別映射
 * @returns {Promise<Object>} { domain: categoryId }
 */
async function getDomainCategories() {
  const result = await chrome.storage.local.get('domainCategories');
  return result.domainCategories || {};
}

/**
 * 將網域分配到類別
 * @param {string} domain - 網域
 * @param {string} categoryId - 類別 ID
 * @returns {Promise<void>}
 * @throws {Error} 如果類別不存在
 */
async function assignDomainToCategory(domain, categoryId) {
  const categories = await getCategories();
  const category = categories.find(c => c.id === categoryId);
  
  if (!category) {
    throw new Error('類別不存在');
  }
  
  const domainCategories = await getDomainCategories();
  domainCategories[domain] = categoryId;
  
  await chrome.storage.local.set({ domainCategories });
}

/**
 * 取得網域的類別
 * @param {string} domain - 網域
 * @returns {Promise<Category|null>} 類別物件或 null
 */
async function getDomainCategory(domain) {
  const domainCategories = await getDomainCategories();
  const categoryId = domainCategories[domain];
  
  if (!categoryId) {
    return null;
  }
  
  const categories = await getCategories();
  return categories.find(c => c.id === categoryId) || null;
}

/**
 * 取得類別下的所有網域
 * @param {string} categoryId - 類別 ID
 * @returns {Promise<string[]>} 網域陣列
 */
async function getDomainsInCategory(categoryId) {
  const domainCategories = await getDomainCategories();
  const domains = [];
  
  for (const [domain, catId] of Object.entries(domainCategories)) {
    if (catId === categoryId) {
      domains.push(domain);
    }
  }
  
  return domains;
}

/**
 * 從類別中移除網域
 * @param {string} domain - 網域
 * @returns {Promise<void>}
 */
async function removeDomainFromCategory(domain) {
  const domainCategories = await getDomainCategories();
  delete domainCategories[domain];
  await chrome.storage.local.set({ domainCategories });
}

// ============ 匯出 ============

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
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
  };
}
