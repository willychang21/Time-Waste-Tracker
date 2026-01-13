import React, { useState, useEffect } from 'react';

import { useTranslation } from 'react-i18next';


function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function DateRangePicker({ startDate, endDate, onChange }) {
  const { t } = useTranslation();
  const presets = {
    today: t('common.today'),
    week: t('common.week'),
    month: t('common.month'),
    custom: t('common.custom')
  };
  const [activePreset, setActivePreset] = useState('week');
  const [customStart, setCustomStart] = useState(getDateKey(startDate));
  const [customEnd, setCustomEnd] = useState(getDateKey(endDate));

  const handlePresetClick = (preset) => {
    setActivePreset(preset);
    const today = new Date();
    let newStart, newEnd;

    switch (preset) {
      case 'today':
        newStart = newEnd = new Date(today);
        break;
      case 'week':
        newStart = new Date(today);
        newStart.setDate(today.getDate() - 6);
        newEnd = new Date(today);
        break;
      case 'month':
        newStart = new Date(today.getFullYear(), today.getMonth(), 1);
        newEnd = new Date(today);
        break;
      case 'custom':
        return;
      default:
        return;
    }

    setCustomStart(getDateKey(newStart));
    setCustomEnd(getDateKey(newEnd));
    onChange({ startDate: newStart, endDate: newEnd });
  };

  const handleCustomDateChange = (type, value) => {
    setActivePreset('custom');
    if (type === 'start') {
      setCustomStart(value);
      const newStart = new Date(value);
      if (!isNaN(newStart.getTime())) onChange({ startDate: newStart, endDate });
    } else {
      setCustomEnd(value);
      const newEnd = new Date(value);
      if (!isNaN(newEnd.getTime())) onChange({ startDate, endDate: newEnd });
    }
  };

  useEffect(() => {
    setCustomStart(getDateKey(startDate));
    setCustomEnd(getDateKey(endDate));
  }, [startDate, endDate]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
      {/* Apple-style Segmented Control */}
      <div className="apple-segmented">
        {Object.entries(presets).map(([key, label]) => (
          <button
            key={key}
            className={`apple-segmented-btn ${activePreset === key ? 'active' : ''}`}
            onClick={() => handlePresetClick(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {activePreset === 'custom' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="date"
            className="apple-input"
            style={{ width: '140px' }}
            value={customStart}
            onChange={(e) => handleCustomDateChange('start', e.target.value)}
          />
          <span className="type-caption" style={{ color: 'var(--text-tertiary)' }}>{t('common.to')}</span>
          <input
            type="date"
            className="apple-input"
            style={{ width: '140px' }}
            value={customEnd}
            onChange={(e) => handleCustomDateChange('end', e.target.value)}
          />
        </div>
      )}
    </div>
  );
}

export default DateRangePicker;
