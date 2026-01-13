import React, { useMemo } from 'react';
import PieChart from './PieChart';
import { useTranslation } from 'react-i18next';
import { createPieChartData, formatTime } from '../utils/chartConfig';

/**
 * 類別時間分佈圓餅圖
 * - Legend 顯示類別名稱 + 時間
 * - Hover 顯示類別名稱 + 百分比
 */
function CategoryPieChart({ stats, loading }) {
  const { t } = useTranslation();
  const getCategoryName = (cat) => {
    if (['waste', 'focus', 'uncategorized'].includes(cat?.id)) return t(`categories.${cat.id}`);
    return cat?.name || t('categories.uncategorized');
  };

  const chartData = useMemo(() => {
    if (!stats?.categoryStats?.length) return null;

    const filteredStats = stats.categoryStats.filter(s => s.seconds > 0);
    if (filteredStats.length === 0) return null;

    const labels = filteredStats.map(s => getCategoryName(s.category));
    const data = filteredStats.map(s => s.seconds);
    const colors = filteredStats.map(s => s.category?.color || '#a1a1a6');

    return createPieChartData(labels, data, colors);
  }, [stats]);

  // Legend items with name + time
  const legendItems = useMemo(() => {
    if (!stats?.categoryStats?.length) return [];
    return stats.categoryStats
      .filter(s => s.seconds > 0)
      .map(s => ({
        name: getCategoryName(s.category),
        time: formatTime(s.seconds),
        color: s.category?.color || '#a1a1a6'
      }));
  }, [stats]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '160px', height: '160px' }}>
        <p style={{ color: 'var(--text-tertiary)', fontSize: '14px' }}>{t('common.loading')}</p>
      </div>
    );
  }

  if (!chartData) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '160px', height: '160px' }}>
        <p style={{ color: 'var(--text-tertiary)', fontSize: '14px' }}>{t('common.no_data')}</p>
      </div>
    );
  }

  // Hover shows: category name + percentage (no time)
  const customOptions = {
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        callbacks: {
          label: function(context) {
            const seconds = context.raw || 0;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = total > 0 ? (seconds / total) * 100 : 0;
            return ` ${context.label}: ${percentage.toFixed(1)}%`;
          }
        }
      }
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
      <PieChart data={chartData} options={customOptions} size={160} />
      {/* Legend shows: category name + time */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {legendItems.map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ 
              width: '12px', 
              height: '12px', 
              borderRadius: '3px', 
              backgroundColor: item.color,
              flexShrink: 0
            }}></span>
            <span className="type-footnote" style={{ color: 'var(--text-primary)' }}>{item.name}</span>
            <span className="type-footnote" style={{ color: 'var(--text-secondary)' }}>{item.time}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default CategoryPieChart;
