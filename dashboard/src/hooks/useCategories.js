import { useState, useEffect, useCallback } from 'react';

/**
 * 預設類別
 */
const DEFAULT_CATEGORIES = [
  { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
  { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true },
  { id: 'uncategorized', name: '未分類', color: '#95a5a6', isDefault: true }
];

/**
 * 類別資料 Hook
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
      // 確保 uncategorized 類別存在
      if (!cats.find(c => c.id === 'uncategorized')) {
        cats = [...cats, { id: 'uncategorized', name: '未分類', color: '#95a5a6', isDefault: true }];
      }
      
      setCategories(cats);
      setDomainCategories(result.domainCategories || {});
    } catch (err) {
      console.error('載入類別資料失敗:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();

    // 監聽 storage 變化以即時更新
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
   * 取得網域的類別
   */
  const getDomainCategory = useCallback((domain) => {
    const categoryId = domainCategories[domain];
    if (!categoryId) return null;
    return categories.find(c => c.id === categoryId) || null;
  }, [categories, domainCategories]);

  /**
   * 取得類別下的所有網域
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
