import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTime } from '../utils/chartConfig';

function UncategorizedDomains({ stats, categories, domainCategories, onRefresh }) {
  const { t } = useTranslation();
  const [selectedCategory, setSelectedCategory] = useState('');
  const [message, setMessage] = useState(null);

  const uncategorizedDomains = useMemo(() => {
    if (!stats?.domainStats?.length) return [];
    return stats.domainStats.filter(d => d.categoryId === 'uncategorized' && d.seconds > 0).sort((a, b) => b.seconds - a.seconds);
  }, [stats]);

  const getCategoryName = (cat) => {
    if (['waste', 'focus', 'uncategorized'].includes(cat?.id)) {
      return t(`categories.${cat.id}`);
    }
    return cat?.name;
  };

  const showMessage = (type, text) => { setMessage({ type, text }); setTimeout(() => setMessage(null), 3000); };

  const handleCategorize = async (domain) => {
    if (!selectedCategory) { showMessage('warning', t('uncategorized.select_category_alert')); return; }
    try {
      const result = await chrome.storage.local.get('domainCategories');
      const cats = result.domainCategories || {};
      cats[domain] = selectedCategory;
      await chrome.storage.local.set({ domainCategories: cats });
      showMessage('success', t('uncategorized.categorized_msg', { domain }));
      if (onRefresh) onRefresh();
    } catch { showMessage('error', t('common.error')); }
  };

  const handleCategorizeAll = async () => {
    if (!selectedCategory) { showMessage('warning', t('uncategorized.select_category_alert')); return; }
    try {
      const result = await chrome.storage.local.get('domainCategories');
      const cats = result.domainCategories || {};
      uncategorizedDomains.forEach(d => cats[d.domain] = selectedCategory);
      await chrome.storage.local.set({ domainCategories: cats });
      showMessage('success', t('uncategorized.categorized_all_msg', { count: uncategorizedDomains.length }));
      if (onRefresh) onRefresh();
    } catch { showMessage('error', t('common.error')); }
  };

  if (uncategorizedDomains.length === 0) return null;

  return (
    <div className="apple-card" style={{ marginTop: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <h2 className="type-headline" style={{ color: 'var(--text-primary)' }}>{t('uncategorized.title')}</h2>
        <span className="type-caption" style={{ padding: '4px 10px', borderRadius: '6px', backgroundColor: 'var(--warning-soft)', color: '#B25000' }}>
          {t('uncategorized.items_count', { count: uncategorizedDomains.length })}
        </span>
      </div>
      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
        <select className="apple-select" style={{ flex: 1 }} value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
          <option value="">{t('uncategorized.select_category')}</option>
          {categories.filter(c => c.id !== 'uncategorized').map(c => <option key={c.id} value={c.id}>{getCategoryName(c)}</option>)}
        </select>
        <button className="apple-btn apple-btn-secondary" onClick={handleCategorizeAll} disabled={!selectedCategory} style={{ opacity: selectedCategory ? 1 : 0.5 }}>
          {t('uncategorized.categorize_all')}
        </button>
      </div>
      {message && (
        <div style={{
          marginBottom: '12px',
          padding: '10px 14px',
          borderRadius: '8px',
          backgroundColor: message.type === 'success' ? 'var(--success-soft)' : message.type === 'warning' ? 'var(--warning-soft)' : '#fef2f2',
          color: message.type === 'success' ? '#15803d' : message.type === 'warning' ? '#B25000' : '#b91c1c'
        }}>
          <span className="type-footnote">{message.text}</span>
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', maxHeight: '280px', overflowY: 'auto' }}>
        {uncategorizedDomains.map(({ domain, seconds }) => (
          <div key={domain} style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '10px 12px',
            borderRadius: '8px',
            transition: 'background-color 150ms'
          }}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-secondary)'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`} style={{ width: '20px', height: '20px', borderRadius: '4px' }} alt="" />
            <span className="type-body" style={{ flex: 1, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{domain}</span>
            <span className="type-caption" style={{ color: 'var(--text-secondary)' }}>{formatTime(seconds)}</span>
            <button
              className="apple-btn apple-btn-text"
              style={{ height: '28px', padding: '0 10px', fontSize: '13px', opacity: selectedCategory ? 1 : 0.4 }}
              onClick={() => handleCategorize(domain)}
              disabled={!selectedCategory}
            >
              {t('uncategorized.categorize')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default UncategorizedDomains;
