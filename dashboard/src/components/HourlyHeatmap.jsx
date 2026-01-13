import React, { useState, useMemo } from 'react';
import { formatTime } from '../utils/chartConfig';

const TIME_PERIODS = {
  night: { labelKey: 'charts.periods.night', hours: [0, 1, 2, 3, 4, 5], icon: '🌙', range: '0-5' },
  morning: { labelKey: 'charts.periods.morning', hours: [6, 7, 8, 9, 10, 11], icon: '☀️', range: '6-11' },
  afternoon: { labelKey: 'charts.periods.afternoon', hours: [12, 13, 14, 15, 16, 17], icon: '🌤', range: '12-17' },
  evening: { labelKey: 'charts.periods.evening', hours: [18, 19, 20, 21, 22, 23], icon: '🌆', range: '18-23' }
};

// 柔和的強度色階
const INTENSITY_COLORS = ['#f5f5f7', '#d4e4f7', '#a8c9ef', '#7dade7', '#5091de', '#0071e3'];

import { useTranslation } from 'react-i18next';

function HourlyHeatmap({ data }) {
  const { t } = useTranslation();
  const [selectedHour, setSelectedHour] = useState(null);

  // Compute period totals
  const { groupedData, totalTime, hasHourlyData } = useMemo(() => {
    // Create 24 hour slots
    const hours = [];
    let hasData = false;
    
    for (let h = 0; h < 24; h++) {
      const hourData = data?.find(d => d.hour === h);
      const totalSeconds = hourData?.totalSeconds || 0;
      if (totalSeconds > 0) hasData = true;
      hours.push(hourData || { hour: h, totalSeconds: 0, intensity: 0, formattedTime: '0 秒' });
    }

    const groups = {};
    for (const [key, period] of Object.entries(TIME_PERIODS)) {
      const periodHours = period.hours.map(h => hours[h]);
      const totalSeconds = periodHours.reduce((sum, h) => sum + (h.totalSeconds || 0), 0);
      groups[key] = {
        ...period,
        hours: periodHours,
        totalSeconds,
        formattedTime: formatTime(totalSeconds)
      };
    }
    
    const total = Object.values(groups).reduce((sum, p) => sum + p.totalSeconds, 0);
    
    return { groupedData: groups, totalTime: total, hasHourlyData: hasData };
  }, [data]);

  // If no hourly data, show a summary card instead of full heatmap
  if (!hasHourlyData) {
    return (
      <div className="apple-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h2 className="type-headline" style={{ color: 'var(--text-primary)' }}>{t('charts.heatmap_title')}</h2>
        </div>
        
        <div style={{ 
          backgroundColor: 'var(--bg-secondary)', 
          borderRadius: '10px', 
          padding: '24px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '32px', marginBottom: '12px' }}>📊</div>
          <p className="type-body" style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>
            {t('charts.heatmap_collecting')}
          </p>
          <p className="type-caption" style={{ color: 'var(--text-tertiary)' }}>
            {t('charts.heatmap_desc')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="apple-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <h2 className="type-headline" style={{ color: 'var(--text-primary)' }}>{t('charts.heatmap_title')}</h2>
        <span className="type-footnote" style={{ color: 'var(--text-secondary)' }}>
          {t('common.total')} {formatTime(totalTime)}
        </span>
      </div>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
        {Object.entries(groupedData).map(([key, period]) => (
          <div key={key} style={{ backgroundColor: 'var(--bg-secondary)', borderRadius: '10px', padding: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '16px' }}>{period.icon}</span>
                <span className="type-footnote" style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{t(period.labelKey)}</span>
              </span>
              <span className="type-footnote" style={{ 
                color: period.totalSeconds > 0 ? 'var(--accent)' : 'var(--text-tertiary)',
                fontWeight: period.totalSeconds > 0 ? 500 : 400
              }}>
                {period.formattedTime}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '4px' }}>
              {period.hours.map(h => (
                <button
                  key={h.hour}
                  onClick={() => setSelectedHour(selectedHour === h.hour ? null : h.hour)}
                  style={{
                    aspectRatio: '1',
                    borderRadius: '6px',
                    border: selectedHour === h.hour ? '2px solid var(--accent)' : 'none',
                    backgroundColor: INTENSITY_COLORS[Math.min(Math.floor((h.intensity || 0) * 5), 5)],
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 500,
                    color: (h.intensity || 0) > 0.5 ? '#fff' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    transition: 'transform 150ms ease-out'
                  }}
                  title={`${h.hour}:00 - ${h.formattedTime || t('common.0_seconds')}`}
                >
                  {h.hour}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {selectedHour !== null && (
        <div style={{
          marginTop: '12px',
          padding: '12px 16px',
          backgroundColor: 'var(--accent-soft)',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div>
            <span className="type-caption" style={{ color: 'var(--accent)' }}>{selectedHour}:00 - {selectedHour}:59</span>
            <div className="type-title-3" style={{ color: 'var(--accent)', marginTop: '2px' }}>
              {data?.find(d => d.hour === selectedHour)?.formattedTime || t('common.0_seconds')}
            </div>
          </div>
          <button
            onClick={() => setSelectedHour(null)}
            style={{ 
              width: '28px', 
              height: '28px', 
              borderRadius: '14px', 
              border: 'none', 
              backgroundColor: 'rgba(0,113,227,0.1)', 
              cursor: 'pointer',
              color: 'var(--accent)',
              fontSize: '14px'
            }}
          >✕</button>
        </div>
      )}
    </div>
  );
}

export default HourlyHeatmap;
