import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTime } from '../utils/chartConfig';

/**
 * 類別明細 - 顯示每個類別內的網站清單和時間
 */
function CategoryBreakdown({ stats, categories, loading }) {
  const { t } = useTranslation();
  const getCategoryName = (cat) => {
    if (['waste', 'focus', 'uncategorized'].includes(cat?.id)) return t(`categories.${cat.id}`);
    return cat?.name;
  };

  const categoryData = useMemo(() => {
    if (!stats?.categoryStats?.length || !stats?.domainStats?.length) return [];
    
    return stats.categoryStats
      .filter(c => c.seconds > 0)
      .map(c => {
        const domains = stats.domainStats
          .filter(d => d.categoryId === c.category?.id && d.seconds > 0)
          .sort((a, b) => b.seconds - a.seconds)
          .slice(0, 8); // Show top 8 domains per category
        
        return { 
          category: c.category, 
          totalSeconds: c.seconds, 
          domains
        };
      })
      .filter(c => c.domains.length > 0);
  }, [stats, categories]);

  if (loading) {
    return (
      <div className="apple-card" style={{ marginBottom: '24px', animation: 'pulse 1.5s infinite' }}>
        <div style={{ height: '16px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '4px', width: '120px', marginBottom: '16px' }}></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
          {[1, 2].map(i => <div key={i} style={{ height: '200px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '10px' }}></div>)}
        </div>
      </div>
    );
  }

  if (categoryData.length === 0) return null;

  return (
    <div className="apple-card" style={{ marginBottom: '24px' }}>
      <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>{t('charts.category_breakdown_title')}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
        {categoryData.map(({ category, totalSeconds, domains }) => (
          <div key={category.id} style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', overflow: 'hidden' }}>
            {/* Category Header */}
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '10px', 
              padding: '14px 16px', 
              borderBottom: '1px solid rgba(0,0,0,0.04)' 
            }}>
              <span style={{ 
                width: '10px', 
                height: '10px', 
                borderRadius: '3px', 
                backgroundColor: category.color 
              }}></span>
              <span className="type-footnote" style={{ 
                flex: 1, 
                fontWeight: 500, 
                color: 'var(--text-primary)' 
              }}>{getCategoryName(category)}</span>
              <span className="type-footnote" style={{ 
                color: 'var(--accent)', 
                fontWeight: 500 
              }}>{formatTime(totalSeconds)}</span>
            </div>
            
            {/* Domain List - directly showing websites and times */}
            <div style={{ padding: '8px 0' }}>
              {domains.map((domain, i) => (
                <div key={domain.domain} style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '10px', 
                  padding: '8px 16px',
                  transition: 'background-color 150ms'
                }}>
                  <img 
                    src={`https://www.google.com/s2/favicons?domain=${domain.domain}&sz=32`} 
                    style={{ width: '16px', height: '16px', borderRadius: '3px' }}
                    alt=""
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                  <span className="type-footnote" style={{ 
                    flex: 1, 
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}>{domain.domain}</span>
                  <span className="type-caption" style={{ 
                    color: 'var(--text-secondary)',
                    fontWeight: 500 
                  }}>{formatTime(domain.seconds)}</span>
                </div>
              ))}
            </div>
            
            {/* Footer with count */}
            <div style={{ 
              padding: '8px 16px 12px', 
              textAlign: 'center', 
              borderTop: '1px solid rgba(0,0,0,0.04)' 
            }}>
              <span className="type-caption" style={{ color: 'var(--text-tertiary)' }}>
                {t('charts.website_count', { count: domains.length })}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default CategoryBreakdown;
