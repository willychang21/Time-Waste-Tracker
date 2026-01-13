/**
 * Statistics Calculator - 計算統計資料和百分比
 * Feature: time-waste-tracker-v2
 */

/**
 * 計算所有網域的時間百分比
 * @param {Object} timeRecord - { domain: seconds }
 * @returns {Array<{domain: string, seconds: number, percentage: number}>}
 */
function calculateDomainPercentages(timeRecord) {
  if (!timeRecord || typeof timeRecord !== 'object') {
    return [];
  }

  const entries = Object.entries(timeRecord);
  if (entries.length === 0) {
    return [];
  }

  const totalSeconds = entries.reduce((sum, [, seconds]) => sum + (seconds || 0), 0);
  
  if (totalSeconds === 0) {
    return entries.map(([domain]) => ({
      domain,
      seconds: 0,
      percentage: 0
    }));
  }

  return entries.map(([domain, seconds]) => ({
    domain,
    seconds: seconds || 0,
    percentage: ((seconds || 0) / totalSeconds) * 100
  }));
}

/**
 * 計算各類別的時間百分比
 * @param {Object} timeRecord - { domain: seconds }
 * @param {Object} domainCategories - { domain: categoryId }
 * @param {Category[]} categories - 類別陣列
 * @returns {Array<{category: Category, seconds: number, percentage: number}>}
 */
function calculateCategoryPercentages(timeRecord, domainCategories, categories) {
  if (!timeRecord || typeof timeRecord !== 'object') {
    return [];
  }
  if (!domainCategories || typeof domainCategories !== 'object') {
    return [];
  }
  if (!categories || !Array.isArray(categories)) {
    return [];
  }

  // 計算每個類別的總時間
  const categoryTimes = {};
  for (const cat of categories) {
    categoryTimes[cat.id] = 0;
  }

  // 累加每個網域的時間到對應類別
  for (const [domain, seconds] of Object.entries(timeRecord)) {
    const categoryId = domainCategories[domain];
    if (categoryId && categoryTimes.hasOwnProperty(categoryId)) {
      categoryTimes[categoryId] += seconds || 0;
    }
  }

  // 計算總時間（只計算有分類的網域）
  const totalSeconds = Object.values(categoryTimes).reduce((sum, s) => sum + s, 0);

  // 產生結果
  return categories.map(category => ({
    category,
    seconds: categoryTimes[category.id] || 0,
    percentage: totalSeconds > 0 
      ? (categoryTimes[category.id] / totalSeconds) * 100 
      : 0
  }));
}

/**
 * 計算單一類別內的網域百分比
 * @param {Object} timeRecord - { domain: seconds }
 * @param {string} categoryId - 類別 ID
 * @param {Object} domainCategories - { domain: categoryId }
 * @returns {Array<{domain: string, seconds: number, percentage: number}>}
 */
function calculateCategoryDomainPercentages(timeRecord, categoryId, domainCategories) {
  if (!timeRecord || typeof timeRecord !== 'object') {
    return [];
  }
  if (!categoryId || typeof categoryId !== 'string') {
    return [];
  }
  if (!domainCategories || typeof domainCategories !== 'object') {
    return [];
  }

  // 找出屬於該類別的網域
  const categoryDomains = [];
  for (const [domain, catId] of Object.entries(domainCategories)) {
    if (catId === categoryId && timeRecord.hasOwnProperty(domain)) {
      categoryDomains.push({
        domain,
        seconds: timeRecord[domain] || 0
      });
    }
  }

  if (categoryDomains.length === 0) {
    return [];
  }

  // 計算類別內總時間
  const totalSeconds = categoryDomains.reduce((sum, d) => sum + d.seconds, 0);

  // 計算百分比
  return categoryDomains.map(d => ({
    domain: d.domain,
    seconds: d.seconds,
    percentage: totalSeconds > 0 ? (d.seconds / totalSeconds) * 100 : 0
  }));
}


/**
 * 取得日期 key (YYYY-MM-DD 格式)
 * @param {Date} date
 * @returns {string}
 */
function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 聚合多個時間紀錄
 * @param {Object[]} records - 時間紀錄陣列 [{ date: string, record: { domain: seconds } }]
 * @returns {Object} 聚合後的時間紀錄 { domain: totalSeconds }
 */
function aggregateTimeRecords(records) {
  if (!records || !Array.isArray(records)) {
    return {};
  }

  const aggregated = {};

  for (const dayData of records) {
    if (!dayData || !dayData.record || typeof dayData.record !== 'object') {
      continue;
    }

    for (const [domain, seconds] of Object.entries(dayData.record)) {
      if (!aggregated[domain]) {
        aggregated[domain] = 0;
      }
      aggregated[domain] += seconds || 0;
    }
  }

  return aggregated;
}

/**
 * 取得日期範圍內的統計資料
 * @param {Date} startDate - 開始日期
 * @param {Date} endDate - 結束日期
 * @returns {Promise<Object>} 統計資料
 */
async function getStatsForDateRange(startDate, endDate) {
  // 取得所有時間紀錄
  const result = await chrome.storage.local.get('timeRecords');
  const timeRecords = result.timeRecords || {};

  // 取得開始和結束日期的 key
  const startKey = getDateKey(startDate);
  const endKey = getDateKey(endDate);

  // 過濾日期範圍內的紀錄（使用字串比較，因為 YYYY-MM-DD 格式可以直接比較）
  const filteredRecords = [];
  
  for (const [dateKey, record] of Object.entries(timeRecords)) {
    // 使用字串比較來判斷日期範圍（YYYY-MM-DD 格式可以直接比較）
    if (dateKey >= startKey && dateKey <= endKey) {
      filteredRecords.push({
        date: dateKey,
        record
      });
    }
  }

  // 聚合紀錄
  const aggregatedRecord = aggregateTimeRecords(filteredRecords);

  return {
    startDate: startKey,
    endDate: endKey,
    records: filteredRecords,
    aggregated: aggregatedRecord
  };
}

// 匯出供其他模組使用
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    calculateDomainPercentages,
    calculateCategoryPercentages,
    calculateCategoryDomainPercentages,
    aggregateTimeRecords,
    getStatsForDateRange,
    getDateKey
  };
}
