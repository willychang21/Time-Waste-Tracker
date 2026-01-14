/**
 * CSV Exporter - Handle CSV export functionality
 * Feature: time-waste-tracker-v2
 * 
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6
 */

/**
 * UTF-8 BOM character, used for Excel compatibility
 */
const UTF8_BOM = '\uFEFF';

/**
 * CSV Column Headers
 */
const CSV_HEADERS = ['日期', '網域', '類別', '時間(秒)', '時間(格式化)'];

/**
 * Format time display
 * @param {number} seconds - Seconds
 * @returns {string} Formatted string (e.g. "2h 30m 15s" or "45m 30s")
 */
function formatTimeForCSV(seconds) {
  if (!seconds || seconds < 0) {
    return '0s';
  }
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  const parts = [];
  if (hours > 0) {
    parts.push(`${hours}h`);
  }
  if (minutes > 0) {
    parts.push(`${minutes}m`);
  }
  if (secs > 0 || parts.length === 0) {
    parts.push(`${secs}s`);
  }
  
  return parts.join(' ');
}

/**
 * Escape CSV field (handle commas, quotes, newlines)
 * @param {string} value - Field value
 * @returns {string} Escaped value
 */
function escapeCSVField(value) {
  if (value === null || value === undefined) {
    return '';
  }
  
  const stringValue = String(value);
  
  // If contains comma, quote or newline, wrap in quotes and escape internal quotes
  if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n') || stringValue.includes('\r')) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  
  return stringValue;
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
 * Generate CSV content
 * @param {Object} data - Export data
 * @param {Object} data.timeRecords - Time records { date: { domain: seconds } }
 * @param {Object} data.domainCategories - Domain category mapping { domain: categoryId }
 * @param {Category[]} data.categories - Category array
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 * @returns {string} CSV string (including UTF-8 BOM)
 */
function generateCSV(data, startDate, endDate) {
  const { timeRecords, domainCategories, categories } = data || {};
  
  // Create Category ID to Name mapping
  const categoryMap = {};
  if (categories && Array.isArray(categories)) {
    for (const cat of categories) {
      categoryMap[cat.id] = cat.name;
    }
  }
  
  // Get date range keys
  const startKey = getDateKey(startDate);
  const endKey = getDateKey(endDate);
  
  // Collect all data rows
  const rows = [];
  
  // Add header row
  rows.push(CSV_HEADERS.map(escapeCSVField).join(','));
  
  // Process time records
  if (timeRecords && typeof timeRecords === 'object') {
    // Get and sort dates
    const sortedDates = Object.keys(timeRecords)
      .filter(dateKey => dateKey >= startKey && dateKey <= endKey)
      .sort();
    
    for (const dateKey of sortedDates) {
      const dayRecord = timeRecords[dateKey];
      
      if (dayRecord && typeof dayRecord === 'object') {
        // Get and sort domains
        const sortedDomains = Object.keys(dayRecord).sort();
        
        for (const domain of sortedDomains) {
          const seconds = dayRecord[domain] || 0;
          const categoryId = domainCategories ? domainCategories[domain] : null;
          const categoryName = categoryId ? (categoryMap[categoryId] || '未分類') : '未分類';
          const formattedTime = formatTimeForCSV(seconds);
          
          const row = [
            dateKey,
            domain,
            categoryName,
            seconds,
            formattedTime
          ].map(escapeCSVField).join(',');
          
          rows.push(row);
        }
      }
    }
  }
  
  // Add UTF-8 BOM and combine all rows
  return UTF8_BOM + rows.join('\n');
}

/**
 * Generate CSV filename
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 * @returns {string} Filename
 */
function generateFilename(startDate, endDate) {
  const startKey = getDateKey(startDate);
  const endKey = getDateKey(endDate);
  return `time-tracker-${startKey}-to-${endKey}.csv`;
}

/**
 * Trigger CSV download
 * @param {string} csvContent - CSV content
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 */
function downloadCSV(csvContent, startDate, endDate) {
  const filename = generateFilename(startDate, endDate);
  
  // Create Blob
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  
  // Create download link
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  
  // Trigger download
  document.body.appendChild(link);
  link.click();
  
  // Cleanup
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Export for other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    UTF8_BOM,
    CSV_HEADERS,
    formatTimeForCSV,
    escapeCSVField,
    getDateKey,
    generateCSV,
    generateFilename,
    downloadCSV
  };
}
