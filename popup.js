/**
 * Popup UI - Statistics display logic
 * Feature: time-waste-tracker-v2
 */

// DOM Elements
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

// V2 New DOM Elements
let currentDomainEl;
let domainFaviconEl;
let categorySelectEl;
let quickAddBtn;
let domainStatusEl;
let openDashboardBtn;
let categoryStatsEl;
let categoryPieChartEl;

// Currently detected domain
let detectedDomain = null;

// Day names - dynamically retrieved from i18n
function getDayNamesLocal() {
  return getDayNames();
}

// ============ Initialization ============

document.addEventListener('DOMContentLoaded', () => {
  // Get DOM elements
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

  // V2 New DOM Elements
  currentDomainEl = document.getElementById('current-domain');
  domainFaviconEl = document.getElementById('domain-favicon');
  categorySelectEl = document.getElementById('category-select');
  quickAddBtn = document.getElementById('quick-add-btn');
  domainStatusEl = document.getElementById('domain-status');
  openDashboardBtn = document.getElementById('open-dashboard-btn');
  categoryStatsEl = document.getElementById('category-stats');
  categoryPieChartEl = document.getElementById('category-pie-chart');

  // Bind events
  toggleTodayDetailsBtn.addEventListener('click', () => toggleDetails('today'));
  toggleWeekDetailsBtn.addEventListener('click', () => toggleDetails('week'));
  resetTodayBtn.addEventListener('click', handleResetToday);
  resetWeekBtn.addEventListener('click', handleResetWeek);

  // V2 New events
  quickAddBtn.addEventListener('click', handleQuickAdd);
  openDashboardBtn.addEventListener('click', openDashboard);

  // Initialize V2 features
  detectCurrentDomain();
  loadCategories();
  
  // Load and cache category data
  loadCachedCategoryData();
  
  // Load statistics
  loadStatistics();

  // Initialize i18n language (read Dashboard settings from localStorage)
  initLanguage();

  // Execute i18n translation
  applyTranslations();

  // Set interval refresh (every 1 second)
  setInterval(loadStatistics, 1000);

  // Listen for Storage changes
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

// ============ V2 New features ============

 /**
  * Detect current tab domain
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
        
        // Update domain status
        await updateDomainStatus();
      } else {
        currentDomainEl.textContent = t('no_domain');
        domainFaviconEl.style.display = 'none';
        detectedDomain = null;
      }
    } else {
      currentDomainEl.textContent = t('no_domain');
      domainFaviconEl.style.display = 'none';
      detectedDomain = null;
    }
  } catch (error) {
    console.error('偵測網域失敗:', error);
    currentDomainEl.textContent = t('detect_failed');
    domainFaviconEl.style.display = 'none';
    detectedDomain = null;
  }
}

 /**
  * Update domain status display (whether categorized)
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
      domainStatusEl.textContent = `${t('categorized')}: ${category.name}`;
      domainStatusEl.className = 'domain-status categorized';
      domainStatusEl.style.color = category.color;
      
      // Pre-select current category
      categorySelectEl.value = category.id;
    } else {
      domainStatusEl.textContent = t('not_categorized');
      domainStatusEl.className = 'domain-status uncategorized';
      categorySelectEl.value = '';
    }
  } catch (error) {
    console.error('更新網域狀態失敗:', error);
    domainStatusEl.textContent = '';
  }
}

 /**
  * Load category options into dropdown
  */
async function loadCategories() {
  try {
    const categories = await getCategories();
    
    // Clear existing options (keep default option)
    categorySelectEl.innerHTML = `<option value="">${t('select_category')}</option>`;
    
    // Add category options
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
  * Handle quick add domain to category
  */
async function handleQuickAdd() {
  if (!detectedDomain) {
    showStatus(t('no_domain'), 'error');
    return;
  }

  const categoryId = categorySelectEl.value;
  if (!categoryId) {
    showStatus(t('please_select_category'), 'error');
    return;
  }

  try {
    await assignDomainToCategory(detectedDomain, categoryId);
    
    const categories = await getCategories();
    const category = categories.find(c => c.id === categoryId);
    
    showStatus(t('added_to', { domain: detectedDomain, category: category.name }), 'success');
    await updateDomainStatus();
    await loadStatistics();
  } catch (error) {
    console.error('新增網域失敗:', error);
    showStatus(t('add_failed') + ': ' + error.message, 'error');
  }
}

 /**
  * Show status message
  * @param {string} message
  * @param {string} type - 'success' or 'error'
  */
function showStatus(message, type) {
  domainStatusEl.textContent = message;
  domainStatusEl.className = `domain-status ${type}`;
  
  // Restore original state after 3 seconds
  setTimeout(() => {
    updateDomainStatus();
  }, 3000);
}

 /**
  * Open dashboard
  */
function openDashboard() {
  chrome.tabs.create({ url: 'dashboard.html#settings' });
}

// Cache previous data for comparison to determine if update is needed
let lastTodayTotal = null;
let lastWeekAverage = null;
let lastCategoryTimes = null;
let lastPieDataStr = null;
let lastDomainBreakdownStr = null;
let lastWeekBreakdownStr = null;

// Cache category and domain-category mapping (avoid re-reading every render)
let cachedCategories = null;
let cachedDomainCategories = null;

 /**
  * Load and cache category data
  */
async function loadCachedCategoryData() {
  cachedCategories = await getCategories();
  cachedDomainCategories = await getDomainCategories();
}

// ============ Data Loading ============

 /**
  * Load statistics (optimized version, avoid flickering)
  */
async function loadStatistics() {
  try {
    const todayRecord = await getTodayRecord();
    const weekRecords = await getWeekRecords();

    const todayTotal = calculateTodayTotal(todayRecord);
    const weekAverage = calculateWeekAverage(weekRecords);

    // Update DOM only when values change (avoid flickering)
    if (lastTodayTotal !== todayTotal) {
      todayTotalEl.textContent = formatTime(todayTotal);
      lastTodayTotal = todayTotal;
    }
    
    if (lastWeekAverage !== weekAverage) {
      weekAverageEl.textContent = formatTime(weekAverage);
      lastWeekAverage = weekAverage;
    }
    
    // Update weekly and domain details only when expanded (synchronous render, avoid flickering)
    if (weekDetailsContent.classList.contains('expanded')) {
      renderWeekBreakdown(weekRecords);
    }
    
    if (todayDetailsContent.classList.contains('expanded')) {
      renderDomainBreakdown(todayRecord);
    }
    
    // V2: Render category stats (synchronous render, avoid flickering)
    renderCategoryStatsOptimized(todayRecord);
  } catch (error) {
    console.error('載入統計資料失敗:', error);
  }
}

// ============ Render Functions ============

 /**
  * Render today's total
  * @param {number} seconds
  */
function renderTodayTotal(seconds) {
  todayTotalEl.textContent = formatTime(seconds);
}

 /**
  * Render week average
  * @param {number} seconds
  */
function renderWeekAverage(seconds) {
  weekAverageEl.textContent = formatTime(seconds);
}

 /**
  * Render weekly breakdown (optimized version, avoid flickering)
  * @param {Object[]} records
  */
function renderWeekBreakdown(records) {
  // Calculate new data string for comparison
  const newDataStr = JSON.stringify(records.map(r => ({
    date: r.date,
    total: calculateTodayTotal(r.record)
  })));
  
  // If data hasn't changed, do not update DOM
  if (newDataStr === lastWeekBreakdownStr) {
    return;
  }
  lastWeekBreakdownStr = newDataStr;

  weekBreakdownEl.innerHTML = '';

  if (records.length === 0) {
    weekBreakdownEl.innerHTML = `<div class="no-data">${t('no_record_week')}</div>`;
    return;
  }

  const dayNamesArr = getDayNamesLocal();

  records.forEach(dayData => {
    const date = new Date(dayData.date);
    const dayName = dayNamesArr[date.getDay()];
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
  * Normalize domain (remove www. prefix, unify lowercase)
  * @param {string} domain - Domain string
  * @returns {string} Normalized domain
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

// Use isSpecialDomain function from storage.js (available globally)

 /**
  * Get time record value (supports V2 and V3 formats)
  * @param {number|Object} value - V2 or V3 format time value
  * @returns {number} Total seconds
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
  * Aggregate time for same normalized domains
  * Supports V2 and V3 formats
  * @param {Object} record - Original record { domain: seconds } or { domain: { total, hourly } }
  * @returns {Object} Aggregated record { normalizedDomain: seconds }
  */
function aggregateDomainTimes(record) {
  const aggregated = {};
  for (const domain of Object.keys(record)) {
    const normalized = normalizeDomainForDisplay(domain);
    // Filter out special domains (use isSpecialDomain from storage.js)
    if (isSpecialDomain(normalized)) continue;
    if (!aggregated[normalized]) {
      aggregated[normalized] = 0;
    }
    // Support V2 (number) and V3 ({ total, hourly }) formats
    aggregated[normalized] += getTimeRecordValuePopup(record[domain]);
  }
  return aggregated;
}

 /**
  * Render today's domain breakdown (grouped version)
  * @param {Object} record - Today's record { domain: seconds }
  */
function renderDomainBreakdown(record) {
  // Aggregate time for same domains (handle merging of www.youtube.com and youtube.com)
  const aggregatedRecord = aggregateDomainTimes(record);
  
  // Group domains
  const groupedDomains = groupDomainsByMainPopup(aggregatedRecord);
  
  // Calculate new data string for comparison
  const newDataStr = JSON.stringify(groupedDomains.map(g => ({ m: g.mainDomain, t: g.totalSeconds })));
  
  // If data hasn't changed, do not update DOM
  if (newDataStr === lastDomainBreakdownStr) {
    return;
  }
  lastDomainBreakdownStr = newDataStr;

  domainBreakdownEl.innerHTML = '';

  if (groupedDomains.length === 0) {
    domainBreakdownEl.innerHTML = `<div class="no-data">${t('no_record_today')}</div>`;
    return;
  }

  // Use cached category data (avoid async operations causing flickering)
  const domainCategories = cachedDomainCategories || {};
  const categories = cachedCategories || [];

  groupedDomains.forEach(group => {
    // Try to find category for main domain (or inherited category)
    const categoryId = domainCategories[group.mainDomain] || domainCategories['www.' + group.mainDomain];
    const category = categories.find(c => c.id === categoryId);
    
    const domainItem = document.createElement('div');
    domainItem.className = 'domain-item';
    
    const categoryBadge = category 
      ? `<span class="category-badge" style="background-color: ${category.color}">${category.name}</span>`
      : '';
    
    // If multiple subdomains, show count badge
    const subCountBadge = group.subdomains.length > 1
      ? `<span class="subdomain-count">${group.subdomains.length}</span>`
      : '';
    
    domainItem.innerHTML = `
      <div class="domain-info">
        <img src="${getFaviconUrl(group.mainDomain)}" class="domain-item-favicon" alt="" />
        <span class="domain-name" title="${group.subdomains.map(s => s.domain).join('\n')}">${group.mainDomain}</span>
        ${subCountBadge}
        ${categoryBadge}
      </div>
      <span class="domain-time">${formatTime(group.totalSeconds)}</span>
    `;
    domainBreakdownEl.appendChild(domainItem);
  });
}

 /**
  * Group domains (Popup version)
  */
function groupDomainsByMainPopup(domainTimes) {
  const groups = {};
  
  for (const [domain, seconds] of Object.entries(domainTimes)) {
    const mainDomain = getMainDomainPopup(domain);
    
    if (!groups[mainDomain]) {
      groups[mainDomain] = {
        mainDomain,
        totalSeconds: 0,
        subdomains: []
      };
    }
    
    groups[mainDomain].totalSeconds += seconds;
    groups[mainDomain].subdomains.push({ domain, seconds });
  }
  
  // Sort by total time (descending)
  return Object.values(groups).sort((a, b) => b.totalSeconds - a.totalSeconds);
}

 /**
  * Extract main domain (Popup version)
  */
function getMainDomainPopup(domain) {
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
  * Render category stats (optimized version, avoid flickering)
  * @param {Object} record - Today's record { domain: seconds }
  */
function renderCategoryStatsOptimized(record) {
  const domains = Object.keys(record);
  
  if (domains.length === 0) {
    if (!categoryStatsEl.querySelector('.no-data')) {
      categoryStatsEl.innerHTML = `<div class="no-data">${t('no_record_today')}</div>`;
    }
    if (categoryPieChartEl && !categoryPieChartEl.querySelector('.no-data')) {
      categoryPieChartEl.innerHTML = `<div class="no-data">${t('no_data')}</div>`;
    }
    lastCategoryTimes = null;
    lastPieDataStr = null;
    return;
  }

  // Use cached category data (avoid async operations causing flickering)
  const domainCategories = cachedDomainCategories || {};
  let categories = cachedCategories || [];
  
  if (categories.length === 0) {
    return; // Wait for category data loading
  }
  
  // Ensure "Uncategorized" category exists
  if (!categories.find(c => c.id === 'uncategorized')) {
    categories = [...categories, { id: 'uncategorized', name: t('uncategorized'), color: '#95a5a6', isDefault: true }];
  }
  
  // Calculate time for each category (use normalized domain to match category)
  const categoryTimes = {};
  let totalTime = 0;
  
  for (const domain of domains) {
    const seconds = record[domain];
    const normalizedDomain = normalizeDomainForDisplay(domain);
    // Try to find category using original or normalized domain
    const categoryId = domainCategories[domain] || 
                       domainCategories[normalizedDomain] || 
                       domainCategories['www.' + normalizedDomain] ||
                       'uncategorized'; // Uncategorized domains go to uncategorized
    
    if (!categoryTimes[categoryId]) {
      categoryTimes[categoryId] = 0;
    }
    categoryTimes[categoryId] += seconds;
    totalTime += seconds;
  }
    
    // Check if category structure changed (need to rebuild DOM)
    const categoryKeys = Object.keys(categoryTimes).sort().join(',');
    const lastCategoryKeys = lastCategoryTimes ? Object.keys(lastCategoryTimes).sort().join(',') : '';
    const structureChanged = categoryKeys !== lastCategoryKeys;
    
    // Prepare pie chart data
    const pieData = [];
    
    if (structureChanged || categoryStatsEl.children.length === 0 || categoryStatsEl.querySelector('.no-data')) {
      // Structure changed, need to rebuild DOM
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
      // Structure unchanged, only update values (do not rebuild DOM, avoid flickering)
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
    
    // If no category has time
    if (categoryStatsEl.children.length === 0) {
      categoryStatsEl.innerHTML = `<div class="no-data">${t('no_category_stats')}</div>`;
    }
    
    // Render pie chart (update only when data changes)
    if (categoryPieChartEl && pieData.length > 0) {
      const newPieDataStr = JSON.stringify(pieData.map(d => ({ p: d.percentage.toFixed(1), c: d.color })));
      if (newPieDataStr !== lastPieDataStr) {
        renderPieChart(pieData);
        lastPieDataStr = newPieDataStr;
      }
    } else if (categoryPieChartEl && !categoryPieChartEl.querySelector('.no-data')) {
      categoryPieChartEl.innerHTML = `<div class="no-data">${t('no_data')}</div>`;
      lastPieDataStr = null;
    }
}

 /**
  * Render SVG pie chart
  * @param {Array} data - [{ name, color, percentage, time }]
  */
function renderPieChart(data) {
  if (!categoryPieChartEl || data.length === 0) return;
  
  const size = 120;
  const center = size / 2;
  const radius = 45;
  
  let currentAngle = -90; // Start from top
  let paths = '';
  
  data.forEach((item, index) => {
    const angle = (item.percentage / 100) * 360;
    const endAngle = currentAngle + angle;
    
    // Calculate arc path
    const startRad = (currentAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    
    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);
    
    const largeArc = angle > 180 ? 1 : 0;
    
    // If only one category, draw full circle
    if (data.length === 1) {
      paths += `<circle cx="${center}" cy="${center}" r="${radius}" fill="${item.color}" />`;
    } else {
      paths += `<path d="M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z" fill="${item.color}" />`;
    }
    
    currentAngle = endAngle;
  });
  
  // Center circle (donut effect)
  const innerRadius = 25;
  
  categoryPieChartEl.innerHTML = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      ${paths}
      <circle cx="${center}" cy="${center}" r="${innerRadius}" fill="var(--bg-secondary)" />
    </svg>
  `;
}

// ============ Interaction handling ============

 /**
  * Expand/Collapse details
  * @param {string} type - 'today' or 'week'
  */
async function toggleDetails(type) {
  if (type === 'today') {
    toggleTodayDetailsBtn.classList.toggle('expanded');
    todayDetailsContent.classList.toggle('expanded');
    // Load data when expanded
    if (todayDetailsContent.classList.contains('expanded')) {
      const todayRecord = await getTodayRecord();
      renderDomainBreakdown(todayRecord);
    }
  } else if (type === 'week') {
    toggleWeekDetailsBtn.classList.toggle('expanded');
    weekDetailsContent.classList.toggle('expanded');
    // Load data when expanded
    if (weekDetailsContent.classList.contains('expanded')) {
      const weekRecords = await getWeekRecords();
      renderWeekBreakdown(weekRecords);
    }
  }
}

 /**
  * Handle reset today
  */
async function handleResetToday() {
  if (confirm(t('confirm_reset_today'))) {
    await resetToday();
    await loadStatistics();
  }
}

 /**
  * Handle reset week
  */
async function handleResetWeek() {
  if (confirm(t('confirm_reset_week'))) {
    await resetWeek();
    await loadStatistics();
  }
}

// i18n Localization - now handled by popup-i18n.js
// Keep this function for backward compatibility
function localizePage() {
  applyTranslations();
}
