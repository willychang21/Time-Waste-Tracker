/**
 * CSV Exporter - 處理 CSV 匯出功能
 * Feature: time-waste-tracker-v2
 * 
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6
 */

/**
 * UTF-8 BOM 字元，用於 Excel 相容性
 */
const UTF8_BOM = '\uFEFF';

/**
 * CSV 欄位標題
 */
const CSV_HEADERS = ['日期', '網域', '類別', '時間(秒)', '時間(格式化)'];

/**
 * 格式化時間顯示
 * @param {number} seconds - 秒數
 * @returns {string} 格式化字串 (如 "2h 30m 15s" 或 "45m 30s")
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
 * 轉義 CSV 欄位值（處理逗號、引號、換行）
 * @param {string} value - 欄位值
 * @returns {string} 轉義後的值
 */
function escapeCSVField(value) {
  if (value === null || value === undefined) {
    return '';
  }
  
  const stringValue = String(value);
  
  // 如果包含逗號、引號或換行，需要用引號包裹並轉義內部引號
  if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n') || stringValue.includes('\r')) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  
  return stringValue;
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
 * 產生 CSV 內容
 * @param {Object} data - 匯出資料
 * @param {Object} data.timeRecords - 時間紀錄 { date: { domain: seconds } }
 * @param {Object} data.domainCategories - 網域類別映射 { domain: categoryId }
 * @param {Category[]} data.categories - 類別陣列
 * @param {Date} startDate - 開始日期
 * @param {Date} endDate - 結束日期
 * @returns {string} CSV 字串（含 UTF-8 BOM）
 */
function generateCSV(data, startDate, endDate) {
  const { timeRecords, domainCategories, categories } = data || {};
  
  // 建立類別 ID 到名稱的映射
  const categoryMap = {};
  if (categories && Array.isArray(categories)) {
    for (const cat of categories) {
      categoryMap[cat.id] = cat.name;
    }
  }
  
  // 取得日期範圍的 key
  const startKey = getDateKey(startDate);
  const endKey = getDateKey(endDate);
  
  // 收集所有資料列
  const rows = [];
  
  // 加入標題列
  rows.push(CSV_HEADERS.map(escapeCSVField).join(','));
  
  // 處理時間紀錄
  if (timeRecords && typeof timeRecords === 'object') {
    // 取得並排序日期
    const sortedDates = Object.keys(timeRecords)
      .filter(dateKey => dateKey >= startKey && dateKey <= endKey)
      .sort();
    
    for (const dateKey of sortedDates) {
      const dayRecord = timeRecords[dateKey];
      
      if (dayRecord && typeof dayRecord === 'object') {
        // 取得並排序網域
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
  
  // 加入 UTF-8 BOM 並組合所有列
  return UTF8_BOM + rows.join('\n');
}

/**
 * 產生 CSV 檔名
 * @param {Date} startDate - 開始日期
 * @param {Date} endDate - 結束日期
 * @returns {string} 檔名
 */
function generateFilename(startDate, endDate) {
  const startKey = getDateKey(startDate);
  const endKey = getDateKey(endDate);
  return `time-tracker-${startKey}-to-${endKey}.csv`;
}

/**
 * 觸發 CSV 下載
 * @param {string} csvContent - CSV 內容
 * @param {Date} startDate - 開始日期
 * @param {Date} endDate - 結束日期
 */
function downloadCSV(csvContent, startDate, endDate) {
  const filename = generateFilename(startDate, endDate);
  
  // 建立 Blob
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  
  // 建立下載連結
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  
  // 觸發下載
  document.body.appendChild(link);
  link.click();
  
  // 清理
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// 匯出供其他模組使用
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
