import React from 'react';
import { useTranslation } from 'react-i18next';

function StreakDisplay({ data }) {
  const { t } = useTranslation();
  if (!data) {
    return (
      <div className="apple-card" style={{ animation: 'pulse 1.5s infinite' }}>
        <div style={{ height: '16px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '4px', width: '100px', marginBottom: '16px' }}></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
          {[1,2,3].map(i => <div key={i} style={{ height: '80px', backgroundColor: 'var(--bg-tertiary)', borderRadius: '8px' }}></div>)}
        </div>
      </div>
    );
  }

  const { currentStreak, longestStreak, totalDays, isAtRisk } = data;

  const stats = [
    { value: currentStreak, label: t('streak.current'), icon: '🔥' },
    { value: longestStreak, label: t('streak.longest'), icon: '⭐' },
    { value: totalDays, label: t('streak.total_days'), icon: '📅' }
  ];

  return (
    <div className="apple-card">
      <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>
        {t('streak.title')}
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
        {stats.map((stat, i) => (
          <div key={i} style={{
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: '10px',
            padding: '16px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '24px', marginBottom: '4px' }}>{stat.icon}</div>
            <div className="type-title-2" style={{ color: 'var(--text-primary)', marginBottom: '2px' }}>
              {stat.value}
            </div>
            <div className="type-caption" style={{ color: 'var(--text-secondary)' }}>
              {stat.label}
            </div>
          </div>
        ))}
      </div>
      {isAtRisk && (
        <div style={{
          marginTop: '12px',
          padding: '10px 12px',
          backgroundColor: 'var(--warning-soft)',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span className="type-footnote" style={{ color: '#B25000' }}>
            {t('streak.at_risk')}
          </span>
        </div>
      )}
    </div>
  );
}

export default StreakDisplay;
