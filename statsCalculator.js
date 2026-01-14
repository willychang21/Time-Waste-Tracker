/**
 * Statistics Calculator - Calculate statistics and percentages
 * Feature: time-waste-tracker-v2
 */

/**
 * Calculate time percentage for all domains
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
 * Calculate time percentage for each category
 * @param {Object} timeRecord - { domain: seconds }
 * @param {Object} domainCategories - { domain: categoryId }
 * @param {Category[]} categories - Category array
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

  // Calculate total time for each category
  const categoryTimes = {};
  for (const cat of categories) {
    categoryTimes[cat.id] = 0;
  }

  // Accumulate time of each domain to corresponding category
  for (const [domain, seconds] of Object.entries(timeRecord)) {
    const categoryId = domainCategories[domain];
    if (categoryId && categoryTimes.hasOwnProperty(categoryId)) {
      categoryTimes[categoryId] += seconds || 0;
    }
  }

  // Calculate total time (only count categorized domains)
  const totalSeconds = Object.values(categoryTimes).reduce((sum, s) => sum + s, 0);

  // Generate result
  return categories.map(category => ({
    category,
    seconds: categoryTimes[category.id] || 0,
    percentage: totalSeconds > 0 
      ? (categoryTimes[category.id] / totalSeconds) * 100 
      : 0
  }));
}

/**
 * Calculate domain percentages within a single category
 * @param {Object} timeRecord - { domain: seconds }
 * @param {string} categoryId - Category ID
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

  // Find domains belonging to this category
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

  // Calculate total time within category
  return categoryDomains.map(d => ({
    domain: d.domain,
    seconds: d.seconds,
    percentage: totalSeconds > 0 ? (d.seconds / totalSeconds) * 100 : 0
  }));
}


/**
 * Get date key (YYYY-MM-DD format)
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
 * Aggregate multiple time records
 * @param {Object[]} records - Time records array [{ date: string, record: { domain: seconds } }]
 * @returns {Object} Aggregated time record { domain: totalSeconds }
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
 * Get statistics for date range
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 * @returns {Promise<Object>} Statistics data
 */
async function getStatsForDateRange(startDate, endDate) {
  // Get all time records
  const result = await chrome.storage.local.get('timeRecords');
  const timeRecords = result.timeRecords || {};

  // Get start and end date keys
  const startKey = getDateKey(startDate);
  const endKey = getDateKey(endDate);

  // Filter records within date range (use string comparison as YYYY-MM-DD format allows direct comparison)
  const filteredRecords = [];
  
  for (const [dateKey, record] of Object.entries(timeRecords)) {
    // Use string comparison to determine date range (YYYY-MM-DD format allows direct comparison)
    if (dateKey >= startKey && dateKey <= endKey) {
      filteredRecords.push({
        date: dateKey,
        record
      });
    }
  }

  // Aggregate records
  const aggregatedRecord = aggregateTimeRecords(filteredRecords);

  return {
    startDate: startKey,
    endDate: endKey,
    records: filteredRecords,
    aggregated: aggregatedRecord
  };
}

// Export for other modules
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
