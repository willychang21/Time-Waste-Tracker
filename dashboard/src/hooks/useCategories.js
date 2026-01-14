import { useState, useEffect, useCallback } from 'react';

/**
 * Default categories
 */
const DEFAULT_CATEGORIES = [
  { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
  { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true },
  { id: 'uncategorized', name: '未分類', color: '#95a5a6', isDefault: true }
];

/**
 * Extract main domain (local version)
 * @param {string} domain - Domain
 * @returns {string} Main domain
 */
function getMainDomainLocal(domain) {
  if (!domain || typeof domain !== 'string') return '';
  
  let normalized = domain.trim().toLowerCase();
  if (normalized.startsWith('www.')) {
    normalized = normalized.substring(4);
  }
  
  const parts = normalized.split('.');
  const specialTlds = ['co.uk', 'com.tw', 'com.cn', 'co.jp', 'com.au', 'co.kr', 'com.br', 'com.hk'];
  
  for (const tld of specialTlds) {
    if (normalized.endsWith('.' + tld)) {
      const tldParts = tld.split('.').length;
      if (parts.length > tldParts + 1) {
        return parts.slice(-tldParts - 1).join('.');
      }
      return normalized;
    }
  }
  
  if (parts.length > 2) {
    return parts.slice(-2).join('.');
  }
  
  return normalized;
}

/**
 * Category Data Hook
 * @returns {Object} { categories, domainCategories, loading, error, refresh }
 */
export function useCategories() {
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [domainCategories, setDomainCategories] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await chrome.storage.local.get(['categories', 'domainCategories']);
      
      let cats = result.categories || DEFAULT_CATEGORIES;
      // Ensure uncategorized category exists
      if (!cats.find(c => c.id === 'uncategorized')) {
        cats = [...cats, { id: 'uncategorized', name: '未分類', color: '#95a5a6', isDefault: true }];
      }
      
      setCategories(cats);
      setDomainCategories(result.domainCategories || {});
    } catch (err) {
      console.error('Failed to load category data:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();

    // Listen to storage changes for real-time updates
    const handleStorageChange = (changes) => {
      if (changes.categories) {
        setCategories(changes.categories.newValue || DEFAULT_CATEGORIES);
      }
      if (changes.domainCategories) {
        setDomainCategories(changes.domainCategories.newValue || {});
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, [loadCategories]);

  /**
   * Get domain category (supports subdomain inheritance)
   * @param {string} domain - Domain
   * @returns {Category|null} Category object or null
   */
  const getDomainCategory = useCallback((domain) => {
    // 1. Find exact match first
    let categoryId = domainCategories[domain];
    
    // 2. If no exact match, try inheriting main domain category
    if (!categoryId) {
      const mainDomain = getMainDomainLocal(domain);
      if (mainDomain && mainDomain !== domain) {
        categoryId = domainCategories[mainDomain];
      }
    }
    
    if (!categoryId) return null;
    return categories.find(c => c.id === categoryId) || null;
  }, [categories, domainCategories]);

  /**
   * Get all domains in category
   */
  const getDomainsInCategory = useCallback((categoryId) => {
    return Object.entries(domainCategories)
      .filter(([, catId]) => catId === categoryId)
      .map(([domain]) => domain);
  }, [domainCategories]);

  return {
    categories,
    domainCategories,
    loading,
    error,
    refresh: loadCategories,
    getDomainCategory,
    getDomainsInCategory
  };
}

export default useCategories;
