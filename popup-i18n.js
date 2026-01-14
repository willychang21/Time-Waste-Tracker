/**
 * Popup i18n - 與 Dashboard 同步語言設定
 * 讀取 localStorage 中的 i18nextLng 來確定使用者選擇的語言
 */

const popupTranslations = {
  'en': {
    popup_title: '⏱️ Time Waste Tracker',
    scanning: 'Scanning...',
    select_category: 'Select Category',
    add_btn: 'Add',
    open_dashboard: '📊 Open Dashboard',
    today_total: 'Today',
    week_avg: 'Week Avg',
    today_stats_title: "Today's Stats",
    today_details_title: "Today's Details",
    week_details_title: 'Weekly Details',
    reset_today: 'Reset Today',
    reset_week: 'Reset Week',
    waste_time: 'Waste Time',
    focus_time: 'Focus Time',
    uncategorized: 'Uncategorized',
    no_domain: 'Cannot detect domain',
    detect_failed: 'Detection failed',
    categorized: 'Categorized',
    not_categorized: 'Not categorized',
    please_select_category: 'Please select category',
    added_to: 'Added {{domain}} to "{{category}}"',
    add_failed: 'Add failed',
    no_record_today: 'No records today',
    no_record_week: 'No records this week',
    no_category_stats: 'No category stats',
    no_data: 'No data',
    confirm_reset_today: 'Reset today\'s tracking records?',
    confirm_reset_week: 'Reset this week\'s tracking records?',
    day_names: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  },
  'zh-TW': {
    popup_title: '⏱️ Time Waste Tracker',
    scanning: '偵測中...',
    select_category: '選擇類別',
    add_btn: '新增',
    open_dashboard: '📊 開啟儀表板',
    today_total: '今日總計',
    week_avg: '週平均',
    today_stats_title: '今日類別統計',
    today_details_title: '今日網域明細',
    week_details_title: '本週每日明細',
    reset_today: '重置今日',
    reset_week: '重置本週',
    waste_time: '浪費時間',
    focus_time: '專注時間',
    uncategorized: '未分類',
    no_domain: '無法偵測網域',
    detect_failed: '偵測失敗',
    categorized: '已分類',
    not_categorized: '尚未分類',
    please_select_category: '請選擇類別',
    added_to: '已將 {{domain}} 加入「{{category}}」',
    add_failed: '新增失敗',
    no_record_today: '今日尚無追蹤紀錄',
    no_record_week: '本週尚無紀錄',
    no_category_stats: '尚無類別統計',
    no_data: '無資料',
    confirm_reset_today: '確定要重置今日的追蹤紀錄嗎？',
    confirm_reset_week: '確定要重置本週的所有追蹤紀錄嗎？',
    day_names: ['週日', '週一', '週二', '週三', '週四', '週五', '週六']
  }
};

// 當前語言
let currentLang = 'en';

/**
 * 從 localStorage 取得使用者選擇的語言
 * @returns {string} 語言代碼 ('en' 或 'zh-TW')
 */
function getStoredLanguage() {
  try {
    const lang = localStorage.getItem('i18nextLng');
    if (lang && (lang === 'zh-TW' || lang.startsWith('zh'))) {
      return 'zh-TW';
    }
    return 'en';
  } catch (e) {
    return 'en';
  }
}

/**
 * 取得翻譯文字
 * @param {string} key - 翻譯鍵值
 * @param {Object} params - 替換參數
 * @returns {string} 翻譯後的文字
 */
function t(key, params = {}) {
  const translations = popupTranslations[currentLang] || popupTranslations['en'];
  let text = translations[key] || key;
  
  // 替換參數 {{param}}
  Object.keys(params).forEach(param => {
    text = text.replace(new RegExp(`{{${param}}}`, 'g'), params[param]);
  });
  
  return text;
}

/**
 * 取得星期名稱陣列
 * @returns {string[]}
 */
function getDayNames() {
  const translations = popupTranslations[currentLang] || popupTranslations['en'];
  return translations.day_names;
}

/**
 * 初始化語言
 */
function initLanguage() {
  currentLang = getStoredLanguage();
}

/**
 * 套用翻譯到整個頁面
 */
function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const key = element.getAttribute('data-i18n');
    const translated = t(key);
    if (translated && translated !== key) {
      if (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA') {
        element.placeholder = translated;
      } else {
        element.textContent = translated;
      }
    }
  });
}
