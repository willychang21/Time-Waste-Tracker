/**
 * ES Module wrapper for analyticsUtils
 * This file provides ESM exports for use with Vite bundler
 * The actual implementation is in analyticsUtils.js (CommonJS for Jest testing)
 */

/**
 * 取得日期 key (YYYY-MM-DD 格式)
 */
export function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 正規化網域（移除 www. 前綴，統一小寫）
 */
export function normalizeDomain(domain) {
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
 */
export function isSpecialDomain(domain) {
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
  
  if (/^[a-z]{32}$/.test(domain)) {
    return true;
  }
  
  return specialPatterns.some(pattern => domain.includes(pattern));
}

/**
 * 取得時間紀錄值（支援 V2 和 V3 格式）
 */
export function getTimeRecordValue(value) {
  if (typeof value === 'number') {
    return value;
  } else if (typeof value === 'object' && value !== null && typeof value.total === 'number') {
    return value.total;
  }
  return 0;
}

/**
 * 取得 V3 格式的 hourly 資料
 */
export function getHourlyData(value) {
  if (typeof value === 'object' && value !== null && typeof value.hourly === 'object') {
    return value.hourly || {};
  }
  return {};
}

/**
 * 取得日期範圍內的所有日期 keys
 */
export function getDateKeysInRange(startDate, endDate) {
  const keys = [];
  const current = new Date(startDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);
  
  while (current <= end) {
    keys.push(getDateKey(current));
    current.setDate(current.getDate() + 1);
  }
  return keys;
}

/**
 * 格式化時間顯示
 */
export function formatTime(seconds) {
  if (seconds < 0) seconds = 0;
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  }
  return `${secs}s`;
}

/**
 * 計算每日趨勢
 */
export function computeDailyTrend(timeRecords, dateRange) {
  if (!timeRecords || !dateRange) return [];
  
  const { startDate, endDate } = dateRange;
  const dateKeys = getDateKeysInRange(startDate, endDate);
  
  return dateKeys.map(dateKey => {
    const dayRecord = timeRecords[dateKey] || {};
    let totalSeconds = 0;
    
    for (const [domain, value] of Object.entries(dayRecord)) {
      const normalized = normalizeDomain(domain);
      if (isSpecialDomain(normalized)) continue;
      totalSeconds += getTimeRecordValue(value);
    }
    
    return {
      date: dateKey,
      totalSeconds,
      formattedTime: formatTime(totalSeconds)
    };
  });
}

/**
 * 計算與上期比較
 */
export function computeComparison(timeRecords, dateRange) {
  if (!timeRecords || !dateRange) return null;
  
  const { startDate, endDate } = dateRange;
  const daysDiff = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
  
  const prevEndDate = new Date(startDate);
  prevEndDate.setDate(prevEndDate.getDate() - 1);
  const prevStartDate = new Date(prevEndDate);
  prevStartDate.setDate(prevStartDate.getDate() - daysDiff + 1);
  
  const currentTrend = computeDailyTrend(timeRecords, dateRange);
  const currentTotal = currentTrend.reduce((sum, d) => sum + d.totalSeconds, 0);
  
  const prevTrend = computeDailyTrend(timeRecords, { startDate: prevStartDate, endDate: prevEndDate });
  const prevTotal = prevTrend.reduce((sum, d) => sum + d.totalSeconds, 0);
  
  const changePercent = prevTotal > 0 
    ? ((currentTotal - prevTotal) / prevTotal) * 100 
    : (currentTotal > 0 ? 100 : 0);
  
  return {
    currentTotal,
    prevTotal,
    changePercent,
    changeDirection: currentTotal > prevTotal ? 'up' : currentTotal < prevTotal ? 'down' : 'same',
    prevTrend
  };
}

/**
 * 計算小時資料（熱力圖用）
 */
export function computeHourlyData(timeRecords, dateRange) {
  if (!timeRecords || !dateRange) return [];
  
  const { startDate, endDate } = dateRange;
  const dateKeys = getDateKeysInRange(startDate, endDate);
  
  const hourlyTotals = {};
  for (let h = 0; h < 24; h++) {
    hourlyTotals[String(h).padStart(2, '0')] = 0;
  }
  
  for (const dateKey of dateKeys) {
    const dayRecord = timeRecords[dateKey] || {};
    for (const [domain, value] of Object.entries(dayRecord)) {
      const normalized = normalizeDomain(domain);
      if (isSpecialDomain(normalized)) continue;
      
      const hourly = getHourlyData(value);
      for (const [hour, seconds] of Object.entries(hourly)) {
        if (hourlyTotals.hasOwnProperty(hour)) {
          hourlyTotals[hour] += seconds;
        }
      }
    }
  }
  
  const maxSeconds = Math.max(...Object.values(hourlyTotals), 1);
  
  return Object.entries(hourlyTotals).map(([hour, totalSeconds]) => {
    const hourNum = parseInt(hour, 10);
    let period;
    if (hourNum >= 6 && hourNum < 12) {
      period = 'morning';
    } else if (hourNum >= 12 && hourNum < 18) {
      period = 'afternoon';
    } else if (hourNum >= 18 && hourNum < 22) {
      period = 'evening';
    } else {
      period = 'night';
    }
    
    return {
      hour: hourNum,
      totalSeconds,
      intensity: totalSeconds / maxSeconds,
      period,
      formattedTime: formatTime(totalSeconds)
    };
  }).sort((a, b) => a.hour - b.hour);
}

/**
 * 計算 Top 網域
 */
export function computeTopDomains(timeRecords, dateRange, limit = 10, domainCategories = {}) {
  if (!timeRecords || !dateRange) return [];
  
  const { startDate, endDate } = dateRange;
  const dateKeys = getDateKeysInRange(startDate, endDate);
  
  const domainTotals = {};
  for (const dateKey of dateKeys) {
    const dayRecord = timeRecords[dateKey] || {};
    for (const [domain, value] of Object.entries(dayRecord)) {
      const normalized = normalizeDomain(domain);
      if (isSpecialDomain(normalized)) continue;
      
      if (!domainTotals[normalized]) {
        domainTotals[normalized] = 0;
      }
      domainTotals[normalized] += getTimeRecordValue(value);
    }
  }
  
  const totalSeconds = Object.values(domainTotals).reduce((sum, s) => sum + s, 0);
  
  const sorted = Object.entries(domainTotals)
    .map(([domain, seconds]) => ({
      domain,
      totalSeconds: seconds,
      percentage: totalSeconds > 0 ? (seconds / totalSeconds) * 100 : 0,
      categoryId: domainCategories[domain] || domainCategories['www.' + domain] || null
    }))
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .slice(0, limit);
  
  return sorted.map((item, index) => ({
    ...item,
    rank: index + 1,
    formattedTime: formatTime(item.totalSeconds)
  }));
}

/**
 * 計算類別趨勢
 */
export function computeCategoryTrend(timeRecords, domainCategories, categories, dateRange) {
  if (!timeRecords || !dateRange || !categories) return [];
  
  const { startDate, endDate } = dateRange;
  const dateKeys = getDateKeysInRange(startDate, endDate);
  
  return dateKeys.map(dateKey => {
    const dayRecord = timeRecords[dateKey] || {};
    const categoryTimes = {};
    
    for (const cat of categories) {
      categoryTimes[cat.id] = 0;
    }
    if (!categoryTimes.hasOwnProperty('uncategorized')) {
      categoryTimes['uncategorized'] = 0;
    }
    
    for (const [domain, value] of Object.entries(dayRecord)) {
      const normalized = normalizeDomain(domain);
      if (isSpecialDomain(normalized)) continue;
      
      const seconds = getTimeRecordValue(value);
      const categoryId = domainCategories[normalized] || 
                         domainCategories[domain] || 
                         domainCategories['www.' + normalized] ||
                         'uncategorized';
      
      if (categoryTimes.hasOwnProperty(categoryId)) {
        categoryTimes[categoryId] += seconds;
      } else {
        categoryTimes['uncategorized'] += seconds;
      }
    }
    
    const dayTotal = Object.values(categoryTimes).reduce((sum, s) => sum + s, 0);
    
    const categoryData = categories.map(cat => ({
      categoryId: cat.id,
      categoryName: cat.name,
      color: cat.color,
      seconds: categoryTimes[cat.id] || 0,
      percentage: dayTotal > 0 ? ((categoryTimes[cat.id] || 0) / dayTotal) * 100 : 0
    }));
    
    return {
      date: dateKey,
      totalSeconds: dayTotal,
      categories: categoryData
    };
  });
}

/**
 * 計算連續使用統計
 */
export function computeStreak(timeRecords) {
  if (!timeRecords) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalDays: 0,
      isAtRisk: true
    };
  }
  
  const daysWithData = [];
  for (const [dateKey, dayRecord] of Object.entries(timeRecords)) {
    let dayTotal = 0;
    for (const value of Object.values(dayRecord)) {
      dayTotal += getTimeRecordValue(value);
    }
    if (dayTotal >= 60) {
      daysWithData.push(dateKey);
    }
  }
  
  daysWithData.sort();
  
  const totalDays = daysWithData.length;
  
  if (totalDays === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalDays: 0,
      isAtRisk: true
    };
  }
  
  const today = new Date();
  const todayKey = getDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getDateKey(yesterday);
  
  const hasTodayRecord = daysWithData.includes(todayKey);
  const isAtRisk = !hasTodayRecord;
  
  let currentStreak = 0;
  let checkDate = hasTodayRecord ? new Date(today) : new Date(yesterday);
  
  if (!hasTodayRecord && !daysWithData.includes(yesterdayKey)) {
    currentStreak = 0;
  } else {
    while (true) {
      const checkKey = getDateKey(checkDate);
      if (daysWithData.includes(checkKey)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }
  
  let longestStreak = 0;
  let tempStreak = 0;
  let prevDate = null;
  
  for (const dateKey of daysWithData) {
    const currentDate = new Date(dateKey + 'T00:00:00');
    
    if (prevDate === null) {
      tempStreak = 1;
    } else {
      const diffDays = Math.round((currentDate - prevDate) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }
    
    prevDate = currentDate;
  }
  longestStreak = Math.max(longestStreak, tempStreak);
  
  return {
    currentStreak,
    longestStreak,
    totalDays,
    isAtRisk
  };
}
