import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

function SettingsPage({ categories, domainCategories, stats, onRefresh }) {
  const { t, i18n } = useTranslation();
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#5AC8FA');
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryMessage, setCategoryMessage] = useState(null);
  const [newDomain, setNewDomain] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [domainMessage, setDomainMessage] = useState(null);
  const [importCategoryId, setImportCategoryId] = useState('');

  useEffect(() => {
    const selectable = categories.filter(c => c.id !== 'uncategorized');
    if (selectable.length > 0 && !selectedCategoryId) {
      setSelectedCategoryId(selectable[0].id);
      setImportCategoryId(selectable[0].id);
    }
  }, [categories, selectedCategoryId]);

  const showCategoryMessage = (type, text) => { setCategoryMessage({ type, text }); setTimeout(() => setCategoryMessage(null), 3000); };
  const showDomainMessage = (type, text) => { setDomainMessage({ type, text }); setTimeout(() => setDomainMessage(null), 3000); };
  const extractDomain = (input) => { if (!input) return null; try { return (input.includes('://') ? new URL(input) : new URL('https://' + input)).hostname.replace(/^www\./, '').toLowerCase(); } catch { return input.split('/')[0].replace(/^www\./, '').toLowerCase(); } };

  const handleAddCategory = async (e) => { e.preventDefault(); if (!newCategoryName.trim()) { showCategoryMessage('warning', t('settings.enter_name')); return; } try { const result = await chrome.storage.local.get('categories'); const cats = result.categories || []; cats.push({ id: 'cat_' + Date.now(), name: newCategoryName.trim(), color: newCategoryColor, isDefault: false }); await chrome.storage.local.set({ categories: cats }); setNewCategoryName(''); showCategoryMessage('success', t('settings.cat_added')); onRefresh(); } catch { showCategoryMessage('error', t('common.error')); } };
  const handleDeleteCategory = async (id, name) => { const catName = (['waste', 'focus', 'uncategorized'].includes(id)) ? t(`categories.${id}`) : name; if (!confirm(t('settings.confirm_delete', { name: catName }))) return; try { const result = await chrome.storage.local.get(['categories', 'domainCategories']); const cats = (result.categories || []).filter(c => c.id !== id); const dc = result.domainCategories || {}; Object.keys(dc).forEach(k => { if (dc[k] === id) delete dc[k]; }); await chrome.storage.local.set({ categories: cats, domainCategories: dc }); showCategoryMessage('success', t('settings.deleted')); onRefresh(); } catch { showCategoryMessage('error', t('common.error')); } };
  const handleUpdateCategory = async (id, name, color) => { try { const result = await chrome.storage.local.get('categories'); const cats = result.categories || []; const idx = cats.findIndex(c => c.id === id); if (idx !== -1) { cats[idx] = { ...cats[idx], name, color }; await chrome.storage.local.set({ categories: cats }); setEditingCategory(null); showCategoryMessage('success', t('settings.updated')); onRefresh(); } } catch { showCategoryMessage('error', t('common.error')); } };
  const handleAddDomain = async (e) => { e.preventDefault(); const domain = extractDomain(newDomain.trim()); if (!domain) { showDomainMessage('warning', t('settings.invalid_domain')); return; } if (!selectedCategoryId) { showDomainMessage('warning', t('settings.select_cat')); return; } try { const result = await chrome.storage.local.get('domainCategories'); const dc = result.domainCategories || {}; if (dc[domain]) { showDomainMessage('warning', t('settings.domain_exists')); return; } dc[domain] = selectedCategoryId; await chrome.storage.local.set({ domainCategories: dc }); setNewDomain(''); showDomainMessage('success', t('settings.domain_added')); onRefresh(); } catch { showDomainMessage('error', t('common.error')); } };
  const handleDeleteDomain = async (domain) => { if (!confirm(t('settings.confirm_delete', { name: domain }))) return; try { const result = await chrome.storage.local.get('domainCategories'); const dc = result.domainCategories || {}; delete dc[domain]; await chrome.storage.local.set({ domainCategories: dc }); showDomainMessage('success', t('settings.deleted')); onRefresh(); } catch { showDomainMessage('error', t('common.error')); } };
  const handleChangeDomainCategory = async (domain, catId) => { try { const result = await chrome.storage.local.get('domainCategories'); const dc = result.domainCategories || {}; dc[domain] = catId; await chrome.storage.local.set({ domainCategories: dc }); onRefresh(); } catch { showDomainMessage('error', t('common.error')); } };
  const handleImportFile = async (e) => { const file = e.target.files[0]; if (!file || !importCategoryId) { e.target.value = ''; return; } try { const content = await file.text(); const domains = [...new Set(content.split(/[\r\n,]+/).map(l => extractDomain(l.trim())).filter(Boolean))]; if (domains.length === 0) { showDomainMessage('warning', t('settings.no_valid_domains')); e.target.value = ''; return; } const result = await chrome.storage.local.get('domainCategories'); const dc = result.domainCategories || {}; let added = 0; domains.forEach(d => { if (!dc[d]) { dc[d] = importCategoryId; added++; } }); await chrome.storage.local.set({ domainCategories: dc }); showDomainMessage('success', t('settings.imported', { count: added })); onRefresh(); } catch { showDomainMessage('error', t('settings.import_failed')); } e.target.value = ''; };

  // Group domains by category - include uncategorized domains from stats
  const groupedDomains = {};
  const seenDomains = new Set();
  
  // First add assigned domains
  Object.entries(domainCategories).forEach(([d, cid]) => {
    const norm = d.replace(/^www\./, '').toLowerCase();
    if (seenDomains.has(norm)) return;
    seenDomains.add(norm);
    if (!groupedDomains[cid]) groupedDomains[cid] = [];
    groupedDomains[cid].push(norm);
  });
  
  // Then add uncategorized domains from stats
  if (stats?.domainStats) {
    const uncategorizedDomains = stats.domainStats
      .filter(d => d.categoryId === 'uncategorized' && d.seconds > 0)
      .map(d => d.domain.replace(/^www\./, '').toLowerCase());
    
    uncategorizedDomains.forEach(domain => {
      if (!seenDomains.has(domain)) {
        seenDomains.add(domain);
        if (!groupedDomains['uncategorized']) groupedDomains['uncategorized'] = [];
        groupedDomains['uncategorized'].push(domain);
      }
    });
  }

  // Ensure uncategorized category is included
  const allCategories = categories.find(c => c.id === 'uncategorized') 
    ? categories 
    : [...categories, { id: 'uncategorized', name: t('categories.uncategorized'), color: '#a1a1a6', isDefault: true }];
  const selectableCategories = allCategories.filter(c => c.id !== 'uncategorized');

  const getCategoryName = (cat) => {
    if (['waste', 'focus', 'uncategorized'].includes(cat.id)) {
      return t(`categories.${cat.id}`);
    }
    return cat.name;
  };

  const renderMessage = (msg) => msg && (
    <div style={{ marginBottom: '16px', padding: '10px 14px', borderRadius: '8px', backgroundColor: msg.type === 'success' ? 'var(--success-soft)' : msg.type === 'warning' ? 'var(--warning-soft)' : '#fef2f2', color: msg.type === 'success' ? '#15803d' : msg.type === 'warning' ? '#B25000' : '#b91c1c' }}>
      <span className="type-footnote">{msg.text}</span>
    </div>
  );

  return (
    <div>
      <header style={{ marginBottom: '32px' }}>
        <h1 className="type-title-1" style={{ color: 'var(--text-primary)', marginBottom: '4px' }}>{t('settings.title')}</h1>
        <p className="type-subhead" style={{ color: 'var(--text-secondary)' }}>{t('settings.subtitle')}</p>
      </header>

      {/* Language Switcher */}
      <section className="apple-card" style={{ marginBottom: '24px' }}>
        <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>{t('settings.language')}</h2>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            className={`apple-btn ${i18n.language === 'zh-TW' ? 'apple-btn-primary' : 'apple-btn-secondary'}`}
            onClick={() => i18n.changeLanguage('zh-TW')}
          >
            繁體中文
          </button>
          <button 
            className={`apple-btn ${i18n.language === 'en' ? 'apple-btn-primary' : 'apple-btn-secondary'}`}
            onClick={() => i18n.changeLanguage('en')}
          >
            English
          </button>
        </div>
      </section>

      {/* Category Management */}
      <section className="apple-card" style={{ marginBottom: '24px' }}>
        <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>{t('settings.manage_categories')}</h2>
        <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
          <input type="text" className="apple-input" style={{ flex: 1 }} placeholder={t('settings.new_cat_placeholder')} value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} maxLength={20} />
          <input type="color" value={newCategoryColor} onChange={(e) => setNewCategoryColor(e.target.value)} style={{ width: '36px', height: '36px', borderRadius: '6px', border: '1px solid rgba(0,0,0,0.1)', cursor: 'pointer' }} />
          <button type="submit" className="apple-btn apple-btn-primary">{t('settings.add')}</button>
        </form>
        {renderMessage(categoryMessage)}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {allCategories.map(cat => (
            <div key={cat.id} style={{ display: 'flex', alignItems: 'center', padding: '10px 12px', borderRadius: '8px', transition: 'background-color 150ms' }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-secondary)'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}>
              {editingCategory === cat.id ? (
                <EditCategoryForm category={cat} onSave={handleUpdateCategory} onCancel={() => setEditingCategory(null)} />
              ) : (
                <>
                  <span style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: cat.color, marginRight: '12px' }}></span>
                  <span className="type-body" style={{ flex: 1, color: 'var(--text-primary)' }}>{getCategoryName(cat)}</span>
                  {cat.isDefault && <span className="type-caption" style={{ padding: '2px 8px', borderRadius: '4px', backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)', marginRight: '8px' }}>{t('settings.default')}</span>}
                  {cat.id !== 'uncategorized' && <button className="apple-btn apple-btn-text" style={{ height: '28px', padding: '0 8px' }} onClick={() => setEditingCategory(cat.id)}>{t('settings.edit')}</button>}
                  {!cat.isDefault && cat.id !== 'uncategorized' && <button className="apple-btn apple-btn-text" style={{ height: '28px', padding: '0 8px', color: '#b91c1c' }} onClick={() => handleDeleteCategory(cat.id, cat.name)}>{t('settings.delete')}</button>}
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Domain Management */}
      <section className="apple-card">
        <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>{t('settings.manage_domains')}</h2>
        <form onSubmit={handleAddDomain} style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
          <input type="text" className="apple-input" style={{ flex: 1 }} placeholder={t('settings.domain_placeholder')} value={newDomain} onChange={(e) => setNewDomain(e.target.value)} />
          <select className="apple-select" value={selectedCategoryId} onChange={(e) => setSelectedCategoryId(e.target.value)}>{selectableCategories.map(c => <option key={c.id} value={c.id}>{getCategoryName(c)}</option>)}</select>
          <button type="submit" className="apple-btn apple-btn-primary">{t('settings.add')}</button>
        </form>
        <div style={{ padding: '14px 16px', backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span className="type-footnote" style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{t('settings.batch_import')}</span>
            <span className="type-caption" style={{ color: 'var(--text-tertiary)' }}>{t('settings.file_support')}</span>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <select className="apple-select" style={{ flex: 1 }} value={importCategoryId} onChange={(e) => setImportCategoryId(e.target.value)}>{selectableCategories.map(c => <option key={c.id} value={c.id}>{getCategoryName(c)}</option>)}</select>
            <input type="file" id="import-file" accept=".txt,.csv" onChange={handleImportFile} style={{ display: 'none' }} />
            <button type="button" className="apple-btn apple-btn-secondary" onClick={() => document.getElementById('import-file').click()}>{t('settings.choose_file')}</button>
          </div>
        </div>
        {renderMessage(domainMessage)}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {allCategories.map(cat => {
            const domains = groupedDomains[cat.id] || [];
            if (domains.length === 0) return null;
            return (
              <div key={cat.id} style={{ border: '1px solid rgba(0,0,0,0.06)', borderRadius: '10px', overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', backgroundColor: cat.id === 'uncategorized' ? 'var(--warning-soft)' : 'var(--bg-secondary)' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: cat.color }}></span>
                  <span className="type-footnote" style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{getCategoryName(cat)}</span>
                  <span className="type-caption" style={{ color: 'var(--text-tertiary)' }}>({domains.length})</span>
                  {cat.id === 'uncategorized' && (
                    <span className="type-caption" style={{ marginLeft: 'auto', color: '#B25000' }}>{t('settings.needs_cat')}</span>
                  )}
                </div>
                <div style={{ padding: '4px 0' }}>
                  {domains.sort().map(domain => (
                    <div key={domain} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 16px' }}>
                      <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`} style={{ width: '16px', height: '16px', borderRadius: '3px' }} alt="" />
                      <span className="type-body" style={{ flex: 1, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{domain}</span>
                      <select className="apple-select" style={{ height: '28px', fontSize: '12px', padding: '0 24px 0 8px' }} value={cat.id === 'uncategorized' ? '' : cat.id} onChange={(e) => handleChangeDomainCategory(domain, e.target.value)}>
                        {cat.id === 'uncategorized' && <option value="">{t('settings.select_cat')}</option>}
                        {selectableCategories.map(c => <option key={c.id} value={c.id}>{getCategoryName(c)}</option>)}
                      </select>
                      {cat.id !== 'uncategorized' && <button className="apple-btn apple-btn-text" style={{ height: '24px', padding: '0 6px', fontSize: '12px', color: '#b91c1c' }} onClick={() => handleDeleteDomain(domain)}>{t('settings.delete')}</button>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {Object.keys(groupedDomains).length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 24px' }}>
              <p className="type-body" style={{ color: 'var(--text-tertiary)' }}>{t('settings.no_domains')}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function EditCategoryForm({ category, onSave, onCancel }) {
  const { t } = useTranslation();
  const [name, setName] = useState(category.name);
  const [color, setColor] = useState(category.color);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
      <input type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ width: '28px', height: '28px', borderRadius: '4px', border: '1px solid rgba(0,0,0,0.1)', cursor: 'pointer' }} />
      <input type="text" className="apple-input" style={{ flex: 1, height: '28px', fontSize: '14px' }} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} />
      <button className="apple-btn apple-btn-primary" style={{ height: '28px', padding: '0 12px' }} onClick={() => onSave(category.id, name, color)}>{t('settings.save')}</button>
      <button className="apple-btn apple-btn-secondary" style={{ height: '28px', padding: '0 12px' }} onClick={onCancel}>{t('settings.cancel')}</button>
    </div>
  );
}

export default SettingsPage;
