import { useState, useEffect, useCallback } from 'react';

// Import computation functions from ESM module
import {
  computeDailyTrend,
  computeComparison,
  computeHourlyData,
  computeTopDomains,
  computeCategoryTrend,
  computeStreak
} from './analyticsUtilsESM.js';

// Re-export for convenience
export {
  computeDailyTrend,
  computeComparison,
  computeHourlyData,
  computeTopDomains,
  computeCategoryTrend,
  computeStreak
};

/**
 * 分析資料 Hook
 * @param {Object} dateRange - { startDate: Date, endDate: Date }
 * @returns {Object} { analytics, loading, error, refresh }
 */
export function useAnalytics(dateRange) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnalytics = useCallback(async () => {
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

      const data = {
        dailyTrend: computeDailyTrend(timeRecords, dateRange),
        comparison: computeComparison(timeRecords, dateRange),
        hourlyData: computeHourlyData(timeRecords, dateRange),
        topDomains: computeTopDomains(timeRecords, dateRange, 10, domainCategories),
        categoryTrend: computeCategoryTrend(timeRecords, domainCategories, categories, dateRange),
        streak: computeStreak(timeRecords)
      };

      setAnalytics(data);
    } catch (err) {
      console.error('載入分析資料失敗:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return { analytics, loading, error, refresh: loadAnalytics };
}

export default useAnalytics;
