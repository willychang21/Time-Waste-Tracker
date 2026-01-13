import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatTime } from '../utils/chartConfig';

function TopDomainsList({ data, categories, domainCategories }) {
  const { t } = useTranslation();
  const getCategoryInfo = (id) => categories?.find(c => c.id === id);

  const getCategoryName = (cat) => {
    if (['waste', 'focus', 'uncategorized'].includes(cat.id)) {
      return t(`categories.${cat.id}`);
    }
    return cat.name;
  };

  if (!data || data.length === 0) {
    return (
      <div className="apple-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <p className="type-body" style={{ color: 'var(--text-tertiary)' }}>{t('charts.no_domain_data')}</p>
      </div>
    );
  }

  return (
    <div className="apple-card">
      <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>{t('charts.top_domains')}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {data.map((item) => {
          const category = getCategoryInfo(item.categoryId);
          return (
            <div 
              key={item.domain} 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '12px', 
                padding: '10px 12px',
                borderRadius: '8px',
                transition: 'background-color 150ms ease-out',
                cursor: 'default'
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-secondary)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              <span className="type-footnote" style={{ 
                width: '24px', 
                height: '24px',
                borderRadius: '12px',
                backgroundColor: item.rank <= 3 ? 'var(--bg-tertiary)' : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                fontWeight: 500
              }}>
                {item.rank}
              </span>
              <img 
                src={`https://www.google.com/s2/favicons?domain=${item.domain}&sz=32`} 
                alt="" 
                style={{ width: '20px', height: '20px', borderRadius: '4px' }}
                onError={(e) => { e.target.style.display = 'none'; }}
              />
              <span className="type-body" style={{ flex: 1, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.domain}
              </span>
              {category && (
                <span className="type-caption" style={{
                  padding: '3px 8px',
                  borderRadius: '4px',
                  backgroundColor: category.color + '18',
                  color: category.color
                }}>
                  {getCategoryName(category)}
                </span>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100px' }}>
                <div style={{ flex: 1, height: '4px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(item.percentage, 100)}%`, height: '100%', backgroundColor: 'var(--accent)', borderRadius: '2px' }}></div>
                </div>
                <span className="type-caption" style={{ color: 'var(--text-secondary)', minWidth: '32px', textAlign: 'right' }}>
                  {item.percentage.toFixed(0)}%
                </span>
              </div>
              <span className="type-footnote" style={{ color: 'var(--text-primary)', fontWeight: 500, minWidth: '60px', textAlign: 'right' }}>
                {formatTime(item.totalSeconds)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default TopDomainsList;
