import React from 'react';
import { useTranslation } from 'react-i18next';
import DateRangePicker from './DateRangePicker';
import StreakDisplay from './StreakDisplay';
import TrendChart from './TrendChart';
import HourlyHeatmap from './HourlyHeatmap';
import TopDomainsList from './TopDomainsList';
import CategoryTrendChart from './CategoryTrendChart';
import { useAnalytics } from '../hooks/useAnalytics';

function AnalyticsPage({ categories, domainCategories, dateRange, onDateRangeChange }) {
  const { t } = useTranslation();
  const { analytics, loading, error } = useAnalytics(dateRange);

  if (error) {
    return (
      <div>
        <header style={{ marginBottom: '32px' }}>
          <h1 className="type-title-1" style={{ color: 'var(--text-primary)', marginBottom: '4px' }}>{t('analytics.title')}</h1>
          <p className="type-subhead" style={{ color: 'var(--text-secondary)' }}>{t('analytics.subtitle')}</p>
        </header>
        <div className="apple-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <p className="type-body" style={{ color: 'var(--text-secondary)' }}>載入分析資料時發生問題</p>
          <p className="type-caption" style={{ color: 'var(--text-tertiary)', marginTop: '8px' }}>{error.message}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <header style={{ marginBottom: '32px' }}>
        <h1 className="type-title-1" style={{ color: 'var(--text-primary)', marginBottom: '4px' }}>{t('analytics.title')}</h1>
        <p className="type-subhead" style={{ color: 'var(--text-secondary)' }}>{t('analytics.subtitle')}</p>
      </header>
      
      <div className="apple-card" style={{ marginBottom: '24px' }}>
        <DateRangePicker startDate={dateRange.startDate} endDate={dateRange.endDate} onChange={onDateRangeChange} />
      </div>

      {loading ? (
        <div className="apple-card" style={{ textAlign: 'center', padding: '64px 24px' }}>
          <div style={{ 
            width: '32px', 
            height: '32px', 
            border: '3px solid var(--bg-tertiary)', 
            borderTopColor: 'var(--accent)', 
            borderRadius: '50%', 
            animation: 'spin 0.8s linear infinite',
            margin: '0 auto 16px'
          }}></div>
          <p className="type-body" style={{ color: 'var(--text-secondary)' }}>{t('common.loading')}</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '24px' }}>
          <StreakDisplay data={analytics?.streak} />
          <TrendChart data={analytics?.dailyTrend} comparison={analytics?.comparison} />
          <HourlyHeatmap data={analytics?.hourlyData} />
          <TopDomainsList data={analytics?.topDomains} categories={categories} domainCategories={domainCategories} />
          <div style={{ gridColumn: 'span 2' }}>
            <CategoryTrendChart data={analytics?.categoryTrend} categories={categories} />
          </div>
        </div>
      )}
    </div>
  );
}

export default AnalyticsPage;
