import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTime } from '../utils/chartConfig';

function formatDateShort(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function CategoryTrendChart({ data, categories }) {
  const { t } = useTranslation();
  const [hoveredBar, setHoveredBar] = useState(null);

  const getCategoryName = (cat) => {
    if (!cat) return '';
    if (['waste', 'focus', 'uncategorized'].includes(cat.id)) {
      return t(`categories.${cat.id}`);
    }
    return cat.name;
  };

  const chartData = useMemo(() => {
    if (!data || data.length === 0 || !categories) return null;
    const maxValue = Math.max(...data.map(d => d.totalSeconds), 1);
    const bars = data.map((day, index) => {
      let y = 0;
      const segments = day.categories.filter(c => c.seconds > 0).map(c => {
        const height = (c.seconds / maxValue) * 100;
        const catInfo = categories.find(cat => cat.id === c.categoryId);
        const seg = { categoryId: c.categoryId, categoryName: getCategoryName(catInfo), color: c.color, seconds: c.seconds, y, height };
        y += height;
        return seg;
      });
      return { date: day.date, totalSeconds: day.totalSeconds, segments, index };
    });
    return { bars, maxValue };
  }, [data, categories, t]);

  if (!chartData) {
    return (
      <div className="apple-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <p className="type-body" style={{ color: 'var(--text-tertiary)' }}>{t('charts.no_category_trend_data')}</p>
      </div>
    );
  }

  const { bars, maxValue } = chartData;

  return (
    <div className="apple-card">
      <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>{t('charts.category_trend_title')}</h2>
      <div style={{ position: 'relative', display: 'flex', height: '180px', paddingBottom: '24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '48px', paddingRight: '8px' }}>
          {[100, 50, 0].map(pct => (
            <span key={pct} className="type-caption" style={{ color: 'var(--text-tertiary)', textAlign: 'right' }}>
              {formatTime(maxValue * pct / 100)}
            </span>
          ))}
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: '4px', borderLeft: '1px solid var(--bg-tertiary)' }}>
          {bars.map((bar, i) => (
            <div 
              key={bar.date} 
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', width: `${Math.max(100 / bars.length - 2, 2)}%`, cursor: 'pointer' }}
              onMouseEnter={() => setHoveredBar(i)}
              onMouseLeave={() => setHoveredBar(null)}
            >
              <div style={{ position: 'relative', width: '100%', height: 'calc(100% - 20px)', borderRadius: '4px 4px 0 0', overflow: 'hidden', opacity: hoveredBar === i ? 0.85 : 1, transition: 'opacity 150ms' }}>
                {bar.segments.map(seg => (
                  <div key={seg.categoryId} style={{ position: 'absolute', left: 0, right: 0, backgroundColor: seg.color, height: `${seg.height}%`, bottom: `${seg.y}%` }} />
                ))}
              </div>
              <span className="type-caption" style={{ color: 'var(--text-tertiary)', marginTop: '4px', fontSize: '10px' }}>
                {i % Math.ceil(bars.length / 7) === 0 || i === bars.length - 1 ? formatDateShort(bar.date) : ''}
              </span>
            </div>
          ))}
        </div>
        {hoveredBar !== null && bars[hoveredBar] && (
          <div style={{
            position: 'absolute',
            top: '-8px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'rgba(0,0,0,0.85)',
            color: 'white',
            padding: '12px 16px',
            borderRadius: '10px',
            minWidth: '140px',
            zIndex: 10
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', paddingBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.2)' }}>
              <span className="type-footnote" style={{ fontWeight: 500 }}>{formatDateShort(bars[hoveredBar].date)}</span>
              <span className="type-footnote" style={{ opacity: 0.8 }}>{formatTime(bars[hoveredBar].totalSeconds)}</span>
            </div>
            {bars[hoveredBar].segments.map(seg => (
              <div key={seg.categoryId} style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: seg.color }}></span>
                <span className="type-caption" style={{ flex: 1, opacity: 0.9 }}>{seg.categoryName}</span>
                <span className="type-caption" style={{ opacity: 0.7 }}>{formatTime(seg.seconds)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px', marginTop: '8px', paddingTop: '12px', borderTop: '1px solid rgba(0,0,0,0.04)' }}>
        {categories.filter(c => c.id !== 'uncategorized').map(cat => (
          <span key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: cat.color }}></span>
            <span className="type-caption" style={{ color: 'var(--text-secondary)' }}>{getCategoryName(cat)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default CategoryTrendChart;
