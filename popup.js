/**
 * Popup UI - 統計顯示邏輯
 * Feature: time-waste-tracker-v2
 */

// DOM 元素
let todayTotalEl;
let weekAverageEl;
let weekBreakdownEl;
let domainBreakdownEl;
let toggleTodayDetailsBtn;
let toggleWeekDetailsBtn;
let todayDetailsContent;
let weekDetailsContent;
let resetTodayBtn;
let resetWeekBtn;

// V2 新增 DOM 元素
let currentDomainEl;
let domainFaviconEl;
let categorySelectEl;
let quickAddBtn;
let domainStatusEl;
let openDashboardBtn;
let categoryStatsEl;
let categoryPieChartEl;

// 當前偵測到的網域
let detectedDomain = null;

// 星期名稱
const dayNames = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

// ============ 初始化 ============

document.addEventListener('DOMContentLoaded', () => {
  // 取得 DOM 元素
  todayTotalEl = document.getElementById('today-total');
  weekAverageEl = document.getElementById('week-average');
  weekBreakdownEl = document.getElementById('week-breakdown');
  domainBreakdownEl = document.getElementById('domain-breakdown');
  toggleTodayDetailsBtn = document.getElementById('toggle-today-details');
  toggleWeekDetailsBtn = document.getElementById('toggle-week-details');
  todayDetailsContent = document.getElementById('today-details-content');
  weekDetailsContent = document.getElementById('week-details-content');
  resetTodayBtn = document.getElementById('reset-today');
  resetWeekBtn = document.getElementById('reset-week');

  // V2 新增 DOM 元素
  currentDomainEl = document.getElementById('current-domain');
  domainFaviconEl = document.getElementById('domain-favicon');
  categorySelectEl = document.getElementById('category-select');
  quickAddBtn = document.getElementById('quick-add-btn');
  domainStatusEl = document.getElementById('domain-status');
  openDashboardBtn = document.getElementById('open-dashboard-btn');
  categoryStatsEl = document.getElementById('category-stats');
  categoryPieChartEl = document.getElementById('category-pie-chart');

  // 綁定事件
  toggleTodayDetailsBtn.addEventListener('click', () => toggleDetails('today'));
  toggleWeekDetailsBtn.addEventListener('click', () => toggleDetails('week'));
  resetTodayBtn.addEventListener('click', handleResetToday);
  resetWeekBtn.addEventListener('click', handleResetWeek);

  // V2 新增事件
  quickAddBtn.addEventListener('click', handleQuickAdd);
  openDashboardBtn.addEventListener('click', openDashboard);

  // 初始化 V2 功能
  detectCurrentDomain();
  loadCategories();
  
  // 載入並快取類別資料
  loadCachedCategoryData();
  
  // 載入統計資料
  loadStatistics();

  // 執行 i18n 翻譯
  localizePage();

  // 設定定時刷新 (每 1 秒)
  setInterval(loadStatistics, 1000);

  // 監聽 Storage 變更
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
      if (changes.timeRecords) {
        loadStatistics();
      }
      if (changes.categories || changes.domainCategories) {
        loadCategories();
        loadCachedCategoryData();
        loadStatistics();
        updateDomainStatus();
      }
    }
  });
});

// ============ V2 新增功能 ============

/**
 * 偵測當前 tab 的網域
 */
async function detectCurrentDomain() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (tab && tab.url) {
      const domain = extractDomain(tab.url);
      
      if (domain && validateDomain(domain)) {
        detectedDomain = domain;
        currentDomainEl.textContent = domain;
        domainFaviconEl.src = getFaviconUrl(domain);
        domainFaviconEl.style.display = 'block';
        
        // 更新網域狀態
        await updateDomainStatus();
      } else {
        currentDomainEl.textContent = '無法偵測網域';
        domainFaviconEl.style.display = 'none';
        detectedDomain = null;
      }
    } else {
      currentDomainEl.textContent = '無法偵測網域';
      domainFaviconEl.style.display = 'none';
      detectedDomain = null;
    }
  } catch (error) {
    console.error('偵測網域失敗:', error);
    currentDomainEl.textContent = '偵測失敗';
    domainFaviconEl.style.display = 'none';
    detectedDomain = null;
  }
}

/**
 * 更新網域狀態顯示（是否已分類）
 */
async function updateDomainStatus() {
  if (!detectedDomain) {
    domainStatusEl.textContent = '';
    domainStatusEl.className = 'domain-status';
    return;
  }

  try {
    const category = await getDomainCategory(detectedDomain);
    
    if (category) {
      domainStatusEl.textContent = `已分類: ${category.name}`;
      domainStatusEl.className = 'domain-status categorized';
      domainStatusEl.style.color = category.color;
      
      // 預選當前類別
      categorySelectEl.value = category.id;
    } else {
      domainStatusEl.textContent = '尚未分類';
      domainStatusEl.className = 'domain-status uncategorized';
      categorySelectEl.value = '';
    }
  } catch (error) {
    console.error('更新網域狀態失敗:', error);
    domainStatusEl.textContent = '';
  }
}

/**
 * 載入類別選項到下拉選單
 */
async function loadCategories() {
  try {
    const categories = await getCategories();
    
    // 清空現有選項（保留預設選項）
    categorySelectEl.innerHTML = '<option value="">選擇類別</option>';
    
    // 新增類別選項
    categories.forEach(category => {
      const option = document.createElement('option');
      option.value = category.id;
      option.textContent = category.name;
      option.style.color = category.color;
      categorySelectEl.appendChild(option);
    });
  } catch (error) {
    console.error('載入類別失敗:', error);
  }
}

/**
 * 處理快速新增網域到類別
 */
async function handleQuickAdd() {
  if (!detectedDomain) {
    showStatus('無法偵測到網域', 'error');
    return;
  }

  const categoryId = categorySelectEl.value;
  if (!categoryId) {
    showStatus('請選擇類別', 'error');
    return;
  }

  try {
    await assignDomainToCategory(detectedDomain, categoryId);
    
    const categories = await getCategories();
    const category = categories.find(c => c.id === categoryId);
    
    showStatus(`已將 ${detectedDomain} 加入「${category.name}」`, 'success');
    await updateDomainStatus();
    await loadStatistics();
  } catch (error) {
    console.error('新增網域失敗:', error);
    showStatus('新增失敗: ' + error.message, 'error');
  }
}

/**
 * 顯示狀態訊息
 * @param {string} message
 * @param {string} type - 'success' 或 'error'
 */
function showStatus(message, type) {
  domainStatusEl.textContent = message;
  domainStatusEl.className = `domain-status ${type}`;
  
  // 3 秒後恢復原狀態
  setTimeout(() => {
    updateDomainStatus();
  }, 3000);
}

/**
 * 開啟儀表板
 */
function openDashboard() {
  chrome.tabs.create({ url: 'dashboard.html#settings' });
}

// 快取上次的資料，用於比較是否需要更新
let lastTodayTotal = null;
let lastWeekAverage = null;
let lastCategoryTimes = null;
let lastPieDataStr = null;
let lastDomainBreakdownStr = null;
let lastWeekBreakdownStr = null;

// 快取類別和網域類別映射（避免每次渲染都重新讀取）
let cachedCategories = null;
let cachedDomainCategories = null;

/**
 * 載入並快取類別資料
 */
async function loadCachedCategoryData() {
  cachedCategories = await getCategories();
  cachedDomainCategories = await getDomainCategories();
}

// ============ 資料載入 ============

/**
 * 載入統計資料（優化版本，避免閃爍）
 */
async function loadStatistics() {
  try {
    const todayRecord = await getTodayRecord();
    const weekRecords = await getWeekRecords();

    const todayTotal = calculateTodayTotal(todayRecord);
    const weekAverage = calculateWeekAverage(weekRecords);

    // 只在數值變化時更新 DOM（避免閃爍）
    if (lastTodayTotal !== todayTotal) {
      todayTotalEl.textContent = formatTime(todayTotal);
      lastTodayTotal = todayTotal;
    }
    
    if (lastWeekAverage !== weekAverage) {
      weekAverageEl.textContent = formatTime(weekAverage);
      lastWeekAverage = weekAverage;
    }
    
    // 週明細和網域明細只在展開時更新（同步渲染，避免閃爍）
    if (weekDetailsContent.classList.contains('expanded')) {
      renderWeekBreakdown(weekRecords);
    }
    
    if (todayDetailsContent.classList.contains('expanded')) {
      renderDomainBreakdown(todayRecord);
    }
    
    // V2: 渲染類別統計（同步渲染，避免閃爍）
    renderCategoryStatsOptimized(todayRecord);
  } catch (error) {
    console.error('載入統計資料失敗:', error);
  }
}

// ============ 渲染函數 ============

/**
 * 渲染今日總計
 * @param {number} seconds
 */
function renderTodayTotal(seconds) {
  todayTotalEl.textContent = formatTime(seconds);
}

/**
 * 渲染週平均
 * @param {number} seconds
 */
function renderWeekAverage(seconds) {
  weekAverageEl.textContent = formatTime(seconds);
}

/**
 * 渲染本週每日明細（優化版本，避免閃爍）
 * @param {Object[]} records
 */
function renderWeekBreakdown(records) {
  // 計算新的資料字串用於比較
  const newDataStr = JSON.stringify(records.map(r => ({
    date: r.date,
    total: calculateTodayTotal(r.record)
  })));
  
  // 如果資料沒變，不更新 DOM
  if (newDataStr === lastWeekBreakdownStr) {
    return;
  }
  lastWeekBreakdownStr = newDataStr;

  weekBreakdownEl.innerHTML = '';

  if (records.length === 0) {
    weekBreakdownEl.innerHTML = '<div class="no-data">本週尚無紀錄</div>';
    return;
  }

  records.forEach(dayData => {
    const date = new Date(dayData.date);
    const dayName = dayNames[date.getDay()];
    const total = calculateTodayTotal(dayData.record);

    const dayItem = document.createElement('div');
    dayItem.className = 'day-item';
    dayItem.innerHTML = `
      <span class="day-name">${dayData.date} (${dayName})</span>
      <span class="day-time">${formatTime(total)}</span>
    `;

    weekBreakdownEl.appendChild(dayItem);
  });
}

/**
 * 正規化網域（移除 www. 前綴，統一小寫）
 * @param {string} domain - 網域字串
 * @returns {string} 正規化後的網域
 */
function normalizeDomainForDisplay(domain) {
  if (!domain || typeof domain !== 'string') {
    return '';
  }
  let normalized = domain.trim().toLowerCase();
  if (normalized.startsWith('www.')) {
    normalized = normalized.substring(4);
  }
  return normalized;
}

// 使用 storage.js 中的 isSpecialDomain 函數（已在全域範圍內可用）

/**
 * 取得時間紀錄值（支援 V2 和 V3 格式）
 * @param {number|Object} value - V2 或 V3 格式的時間值
 * @returns {number} 總秒數
 */
function getTimeRecordValuePopup(value) {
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
 * @param {Object} record - 原始紀錄 { domain: seconds } 或 { domain: { total, hourly } }
 * @returns {Object} 聚合後的紀錄 { normalizedDomain: seconds }
 */
function aggregateDomainTimes(record) {
  const aggregated = {};
  for (const domain of Object.keys(record)) {
    const normalized = normalizeDomainForDisplay(domain);
    // 過濾掉特殊網域（使用 storage.js 中的 isSpecialDomain）
    if (isSpecialDomain(normalized)) continue;
    if (!aggregated[normalized]) {
      aggregated[normalized] = 0;
    }
    // 支援 V2 (number) 和 V3 ({ total, hourly }) 格式
    aggregated[normalized] += getTimeRecordValuePopup(record[domain]);
  }
  return aggregated;
}

/**
 * 渲染今日各網域明細（含 Favicon，優化版本避免閃爍）
 * @param {Object} record - 今日紀錄 { domain: seconds }
 */
function renderDomainBreakdown(record) {
  // 聚合相同網域的時間（處理 www.youtube.com 和 youtube.com 合併）
  const aggregatedRecord = aggregateDomainTimes(record);
  
  // 計算新的資料字串用於比較
  const newDataStr = JSON.stringify(
    Object.entries(aggregatedRecord)
      .sort((a, b) => b[1] - a[1])
      .map(([d, s]) => ({ d, s }))
  );
  
  // 如果資料沒變，不更新 DOM
  if (newDataStr === lastDomainBreakdownStr) {
    return;
  }
  lastDomainBreakdownStr = newDataStr;

  domainBreakdownEl.innerHTML = '';

  const domains = Object.keys(aggregatedRecord);
  
  if (domains.length === 0) {
    domainBreakdownEl.innerHTML = '<div class="no-data">今日尚無追蹤紀錄</div>';
    return;
  }

  // 按時間排序（由多到少）
  const sortedDomains = domains.sort((a, b) => aggregatedRecord[b] - aggregatedRecord[a]);

  // 使用快取的類別資料（避免 async 操作導致閃爍）
  const domainCategories = cachedDomainCategories || {};
  const categories = cachedCategories || [];

  sortedDomains.forEach(domain => {
    const seconds = aggregatedRecord[domain];
    // 嘗試用正規化後的網域找類別
    const categoryId = domainCategories[domain] || domainCategories['www.' + domain];
    const category = categories.find(c => c.id === categoryId);
    
    const domainItem = document.createElement('div');
    domainItem.className = 'domain-item';
    
    const categoryBadge = category 
      ? `<span class="category-badge" style="background-color: ${category.color}">${category.name}</span>`
      : '';
    
    domainItem.innerHTML = `
      <div class="domain-info">
        <img src="${getFaviconUrl(domain)}" class="domain-item-favicon" alt="" />
        <span class="domain-name" title="${domain}">${domain}</span>
        ${categoryBadge}
      </div>
      <span class="domain-time">${formatTime(seconds)}</span>
    `;
    domainBreakdownEl.appendChild(domainItem);
  });
}

/**
 * 渲染類別統計（優化版本，避免閃爍）
 * @param {Object} record - 今日紀錄 { domain: seconds }
 */
function renderCategoryStatsOptimized(record) {
  const domains = Object.keys(record);
  
  if (domains.length === 0) {
    if (!categoryStatsEl.querySelector('.no-data')) {
      categoryStatsEl.innerHTML = '<div class="no-data">今日尚無追蹤紀錄</div>';
    }
    if (categoryPieChartEl && !categoryPieChartEl.querySelector('.no-data')) {
      categoryPieChartEl.innerHTML = '<div class="no-data">無資料</div>';
    }
    lastCategoryTimes = null;
    lastPieDataStr = null;
    return;
  }

  // 使用快取的類別資料（避免 async 操作導致閃爍）
  const domainCategories = cachedDomainCategories || {};
  let categories = cachedCategories || [];
  
  if (categories.length === 0) {
    return; // 等待類別資料載入
  }
  
  // 確保「未分類」類別存在
  if (!categories.find(c => c.id === 'uncategorized')) {
    categories = [...categories, { id: 'uncategorized', name: '未分類', color: '#95a5a6', isDefault: true }];
  }
  
  // 計算各類別的時間（使用正規化網域來匹配類別）
  const categoryTimes = {};
  let totalTime = 0;
  
  for (const domain of domains) {
    const seconds = record[domain];
    const normalizedDomain = normalizeDomainForDisplay(domain);
    // 嘗試用原始網域或正規化網域找類別
    const categoryId = domainCategories[domain] || 
                       domainCategories[normalizedDomain] || 
                       domainCategories['www.' + normalizedDomain] ||
                       'uncategorized'; // 未分類網域歸入 uncategorized
    
    if (!categoryTimes[categoryId]) {
      categoryTimes[categoryId] = 0;
    }
    categoryTimes[categoryId] += seconds;
    totalTime += seconds;
  }
    
    // 檢查類別結構是否改變（需要重建 DOM）
    const categoryKeys = Object.keys(categoryTimes).sort().join(',');
    const lastCategoryKeys = lastCategoryTimes ? Object.keys(lastCategoryTimes).sort().join(',') : '';
    const structureChanged = categoryKeys !== lastCategoryKeys;
    
    // 準備圓餅圖資料
    const pieData = [];
    
    if (structureChanged || categoryStatsEl.children.length === 0 || categoryStatsEl.querySelector('.no-data')) {
      // 結構改變，需要重建 DOM
      categoryStatsEl.innerHTML = '';
      
      categories.forEach(category => {
        const time = categoryTimes[category.id] || 0;
        if (time > 0) {
          const percentage = totalTime > 0 ? ((time / totalTime) * 100).toFixed(1) : 0;
          
          pieData.push({
            name: category.name,
            color: category.color,
            percentage: parseFloat(percentage),
            time: time
          });
          
          const categoryItem = document.createElement('div');
          categoryItem.className = 'category-stat-item';
          categoryItem.dataset.categoryId = category.id;
          categoryItem.innerHTML = `
            <div class="category-info">
              <span class="category-color" style="background-color: ${category.color}"></span>
              <span class="category-name">${category.name}</span>
              <span class="category-percentage">${percentage}%</span>
            </div>
            <span class="category-time">${formatTime(time)}</span>
          `;
          categoryStatsEl.appendChild(categoryItem);
        }
      });
    } else {
      // 結構沒變，只更新數值（不重建 DOM，避免閃爍）
      categories.forEach(category => {
        const time = categoryTimes[category.id] || 0;
        if (time > 0) {
          const percentage = totalTime > 0 ? ((time / totalTime) * 100).toFixed(1) : 0;
          
          pieData.push({
            name: category.name,
            color: category.color,
            percentage: parseFloat(percentage),
            time: time
          });
          
          const item = categoryStatsEl.querySelector(`[data-category-id="${category.id}"]`);
          if (item) {
            const timeEl = item.querySelector('.category-time');
            const percentEl = item.querySelector('.category-percentage');
            if (timeEl) timeEl.textContent = formatTime(time);
            if (percentEl) percentEl.textContent = `${percentage}%`;
          }
        }
      });
    }
    
    lastCategoryTimes = { ...categoryTimes };
    
    // 如果沒有任何類別有時間
    if (categoryStatsEl.children.length === 0) {
      categoryStatsEl.innerHTML = '<div class="no-data">尚無類別統計</div>';
    }
    
    // 渲染圓餅圖（只在資料改變時更新）
    if (categoryPieChartEl && pieData.length > 0) {
      const newPieDataStr = JSON.stringify(pieData.map(d => ({ p: d.percentage.toFixed(1), c: d.color })));
      if (newPieDataStr !== lastPieDataStr) {
        renderPieChart(pieData);
        lastPieDataStr = newPieDataStr;
      }
    } else if (categoryPieChartEl && !categoryPieChartEl.querySelector('.no-data')) {
      categoryPieChartEl.innerHTML = '<div class="no-data">無資料</div>';
      lastPieDataStr = null;
    }
}

/**
 * 渲染 SVG 圓餅圖
 * @param {Array} data - [{ name, color, percentage, time }]
 */
function renderPieChart(data) {
  if (!categoryPieChartEl || data.length === 0) return;
  
  const size = 120;
  const center = size / 2;
  const radius = 45;
  
  let currentAngle = -90; // 從頂部開始
  let paths = '';
  
  data.forEach((item, index) => {
    const angle = (item.percentage / 100) * 360;
    const endAngle = currentAngle + angle;
    
    // 計算弧線路徑
    const startRad = (currentAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    
    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);
    
    const largeArc = angle > 180 ? 1 : 0;
    
    // 如果只有一個類別，畫完整圓
    if (data.length === 1) {
      paths += `<circle cx="${center}" cy="${center}" r="${radius}" fill="${item.color}" />`;
    } else {
      paths += `<path d="M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z" fill="${item.color}" />`;
    }
    
    currentAngle = endAngle;
  });
  
  // 中心圓（甜甜圈效果）
  const innerRadius = 25;
  
  categoryPieChartEl.innerHTML = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      ${paths}
      <circle cx="${center}" cy="${center}" r="${innerRadius}" fill="var(--bg-secondary)" />
    </svg>
  `;
}

// ============ 互動處理 ============

/**
 * 展開/收合詳細資訊
 * @param {string} type - 'today' 或 'week'
 */
async function toggleDetails(type) {
  if (type === 'today') {
    toggleTodayDetailsBtn.classList.toggle('expanded');
    todayDetailsContent.classList.toggle('expanded');
    // 展開時載入資料
    if (todayDetailsContent.classList.contains('expanded')) {
      const todayRecord = await getTodayRecord();
      renderDomainBreakdown(todayRecord);
    }
  } else if (type === 'week') {
    toggleWeekDetailsBtn.classList.toggle('expanded');
    weekDetailsContent.classList.toggle('expanded');
    // 展開時載入資料
    if (weekDetailsContent.classList.contains('expanded')) {
      const weekRecords = await getWeekRecords();
      renderWeekBreakdown(weekRecords);
    }
  }
}

/**
 * 處理重置今日
 */
async function handleResetToday() {
  if (confirm('確定要重置今日的追蹤紀錄嗎？')) {
    await resetToday();
    await loadStatistics();
  }
}

/**
 * 處理重置本週
 */
async function handleResetWeek() {
  if (confirm('確定要重置本週的所有追蹤紀錄嗎？')) {
    await resetWeek();
    await loadStatistics();
  }
}

// i18n Localization
function localizePage() {
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const key = element.getAttribute('data-i18n');
    const message = chrome.i18n.getMessage(key);
    if (message) {
      if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
        element.placeholder = message;
      } else {
        element.textContent = message;
      }
    }
  });
}
