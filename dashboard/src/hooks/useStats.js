import { useState, useEffect, useCallback } from 'react';

/**
 * 取得日期 key (YYYY-MM-DD 格式)
 */
function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 正規化網域（移除 www. 前綴，統一小寫）
 */
function normalizeDomain(domain) {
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
 * 檢查是否為特殊網域（不應顯示）
 * 與 storage.js 中的 isSpecialDomain 保持一致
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
  
  // 檢查是否為擴充功能 ID 格式（32 個小寫字母）
  if (/^[a-z]{32}$/.test(domain)) {
    return true;
  }
  
  return specialPatterns.some(pattern => domain.includes(pattern));
}

/**
 * 取得時間紀錄值（支援 V2 和 V3 格式）
 * V2 格式: number (總秒數)
 * V3 格式: { total: number, hourly: { "HH": number } }
 * @param {number|Object} value - V2 或 V3 格式的時間值
 * @returns {number} 總秒數
 */
function getTimeRecordValue(value) {
  if (typeof value === 'number') {
    return value;
  } else if (typeof value === 'object' && value !== null && typeof value.total === 'number') {
    return value.total;
  }
  return 0;
}

/**
 * 聚合相同正規化網域的時間
 * 支援 V2 和 V3 格式
 */
function aggregateDomainTimes(record) {
  const aggregated = {};
  for (const [domain, value] of Object.entries(record)) {
    const normalized = normalizeDomain(domain);
    // 過濾掉特殊網域
    if (isSpecialDomain(normalized)) continue;
    // 支援 V2 (number) 和 V3 ({ total, hourly }) 格式
    aggregated[normalized] = (aggregated[normalized] || 0) + getTimeRecordValue(value);
  }
  return aggregated;
}

/**
 * 計算統計資料
 */
function computeStats(timeRecords, domainCategories, categories, dateRange) {
  const { startDate, endDate } = dateRange;
  const startKey = getDateKey(startDate);
  const endKey = getDateKey(endDate);
  const todayKey = getDateKey(new Date());

  // 過濾日期範圍內的紀錄
  const filteredRecords = [];
  let todayTotal = 0;
  let weekTotal = 0;

  for (const [dateKey, record] of Object.entries(timeRecords)) {
    if (dateKey >= startKey && dateKey <= endKey) {
      // 聚合相同網域（如 www.youtube.com 和 youtube.com）
      const aggregatedRecord = aggregateDomainTimes(record);
      filteredRecords.push({ date: dateKey, record: aggregatedRecord });
      const dayTotal = Object.values(aggregatedRecord).reduce((sum, s) => sum + s, 0);
      weekTotal += dayTotal;
      if (dateKey === todayKey) {
        todayTotal = dayTotal;
      }
    }
  }

  // 聚合時間紀錄
  const aggregated = {};
  for (const { record } of filteredRecords) {
    for (const [domain, seconds] of Object.entries(record)) {
      aggregated[domain] = (aggregated[domain] || 0) + seconds;
    }
  }

  // 計算網域百分比
  const totalSeconds = Object.values(aggregated).reduce((sum, s) => sum + s, 0);
  const domainStats = Object.entries(aggregated)
    .map(([domain, seconds]) => {
      // 嘗試用正規化網域或原始網域找類別
      const categoryId = domainCategories[domain] || 
                         domainCategories['www.' + domain] ||
                         domainCategories[normalizeDomain(domain)] ||
                         'uncategorized'; // 未分類網域歸入 uncategorized
      return {
        domain,
        seconds,
        percentage: totalSeconds > 0 ? (seconds / totalSeconds) * 100 : 0,
        categoryId
      };
    })
    .sort((a, b) => b.seconds - a.seconds);

  // 計算類別統計
  const categoryTimes = {};
  for (const cat of categories) {
    categoryTimes[cat.id] = 0;
  }
  // 確保 uncategorized 類別存在
  if (!categoryTimes.hasOwnProperty('uncategorized')) {
    categoryTimes['uncategorized'] = 0;
  }
  
  for (const [domain, seconds] of Object.entries(aggregated)) {
    // 嘗試用正規化網域或原始網域找類別
    const catId = domainCategories[domain] || 
                  domainCategories['www.' + domain] ||
                  domainCategories[normalizeDomain(domain)] ||
                  'uncategorized'; // 未分類網域歸入 uncategorized
    if (categoryTimes.hasOwnProperty(catId)) {
      categoryTimes[catId] += seconds;
    } else {
      // 如果類別不存在，歸入未分類
      categoryTimes['uncategorized'] += seconds;
    }
  }

  const categoryTotal = Object.values(categoryTimes).reduce((sum, s) => sum + s, 0);
  const categoryStats = categories.map(cat => ({
    category: cat,
    seconds: categoryTimes[cat.id] || 0,
    percentage: categoryTotal > 0 ? (categoryTimes[cat.id] / categoryTotal) * 100 : 0
  }));

  // 計算每日平均
  const daysWithData = filteredRecords.filter(r => 
    Object.values(r.record).reduce((sum, s) => sum + s, 0) > 0
  ).length;
  const weekAverage = daysWithData > 0 ? Math.round(weekTotal / daysWithData) : 0;

  return {
    todayTotal,
    weekTotal,
    weekAverage,
    domainStats,
    categoryStats,
    aggregated,
    filteredRecords
  };
}

/**
 * 統計資料 Hook
 * @param {Object} dateRange - { startDate: Date, endDate: Date }
 * @returns {Object} { stats, loading, error, refresh }
 */
export function useStats(dateRange) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await chrome.storage.local.get([
        'timeRecords',
        'categories',
        'domainCategories'
      ]);

      const timeRecords = result.timeRecords || {};
      const categories = result.categories || [
        { id: 'waste', name: '浪費時間', color: '#e74c3c', isDefault: true },
        { id: 'focus', name: '專注時間', color: '#27ae60', isDefault: true },
        { id: 'uncategorized', name: '未分類', color: '#95a5a6', isDefault: true }
      ];
      const domainCategories = result.domainCategories || {};

      const computedStats = computeStats(timeRecords, domainCategories, categories, dateRange);
      
      // 確保 uncategorized 類別存在於 categories 中
      if (!categories.find(c => c.id === 'uncategorized')) {
        categories.push({ id: 'uncategorized', name: '未分類', color: '#95a5a6', isDefault: true });
      }
      
      setStats(computedStats);
    } catch (err) {
      console.error('載入統計資料失敗:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    loadStats();

    // Dashboard 頁面只監聽 categories 和 domainCategories 變化
    // 不監聽 timeRecords 變化，避免因為 background.js 每秒更新而導致刷新
    // 使用者可以手動刷新頁面或點擊刷新按鈕來更新時間統計
    
    const handleStorageChange = (changes) => {
      // 只有 categories 或 domainCategories 變化時更新
      if (changes.categories || changes.domainCategories) {
        loadStats();
      }
      // 不監聽 timeRecords 變化，避免頻繁刷新
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [loadStats]);

  return { stats, loading, error, refresh: loadStats };
}

export default useStats;
