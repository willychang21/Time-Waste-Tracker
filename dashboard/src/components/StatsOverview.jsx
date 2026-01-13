import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatTime } from '../utils/chartConfig';

function StatsOverview({ stats, loading }) {
  const { t } = useTranslation();

  const getCategoryName = (cat) => {
    if (!cat) return '';
    if (['waste', 'focus', 'uncategorized'].includes(cat.id)) {
      return t(`categories.${cat.id}`);
    }
    return cat.name;
  };

  if (loading) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="apple-card" style={{ animation: 'pulse 1.5s infinite' }}>
            <div style={{ height: '12px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '4px', width: '60px', marginBottom: '12px' }}></div>
            <div style={{ height: '28px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '4px', width: '80px', marginBottom: '8px' }}></div>
            <div style={{ height: '10px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '4px', width: '50px' }}></div>
          </div>
        ))}
      </div>
    );
  }

  const { todayTotal = 0, weekTotal = 0, weekAverage = 0, categoryStats = [] } = stats || {};
  const topCategory = categoryStats.length > 0
    ? categoryStats.reduce((max, cat) => cat.seconds > max.seconds ? cat : max, categoryStats[0])
    : null;

  const statCards = [
    { label: t('dashboard.today_time'), value: formatTime(todayTotal), subtext: t('dashboard.today_sub'), accent: true },
    { label: t('dashboard.week_total'), value: formatTime(weekTotal), subtext: t('dashboard.week_sub') },
    { label: t('dashboard.daily_avg'), value: formatTime(weekAverage), subtext: t('dashboard.daily_sub') }
  ];

  if (topCategory) {
    statCards.push({
      label: t('dashboard.most_used'),
      value: getCategoryName(topCategory.category) || t('common.uncategorized'),
      subtext: formatTime(topCategory.seconds),
      color: topCategory.category?.color
    });
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
      {statCards.map((stat, index) => (
        <div key={index} className="apple-card" style={{ padding: '20px' }}>
          <p className="type-caption" style={{ 
            color: 'var(--text-secondary)', 
            marginBottom: '8px',
            textTransform: 'uppercase',
            letterSpacing: '0.5px'
          }}>
            {stat.label}
          </p>
          <p className="type-title-2" style={{ 
            color: stat.color || (stat.accent ? 'var(--accent)' : 'var(--text-primary)'),
            marginBottom: '4px'
          }}>
            {stat.value}
          </p>
          <p className="type-caption" style={{ color: 'var(--text-tertiary)' }}>
            {stat.subtext}
          </p>
        </div>
      ))}
    </div>
  );
}

export default StatsOverview;
