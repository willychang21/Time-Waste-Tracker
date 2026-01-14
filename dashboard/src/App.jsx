import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Sidebar from './components/Sidebar';
import StatsOverview from './components/StatsOverview';
import DateRangePicker from './components/DateRangePicker';
import CategoryPieChart from './components/CategoryPieChart';
import DomainPieChart from './components/DomainPieChart';
import CategoryBreakdown from './components/CategoryBreakdown';
import UncategorizedDomains from './components/UncategorizedDomains';
import ExportButton from './components/ExportButton';
import SettingsPage from './components/SettingsPage';
import AnalyticsPage from './components/AnalyticsPage';
import { useStats } from './hooks/useStats';
import { useCategories } from './hooks/useCategories';

function App() {
  const { t } = useTranslation();
  const getInitialPage = () => {
    const hash = window.location.hash.replace('#', '');
    if (['dashboard', 'settings', 'analytics'].includes(hash)) return hash;
    return 'dashboard';
  };

  const [currentPage, setCurrentPage] = useState(getInitialPage);
  const [dateRange, setDateRange] = useState(() => {
    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(today.getDate() - 6);
    return { startDate: weekAgo, endDate: today };
  });

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (['dashboard', 'settings', 'analytics'].includes(hash)) setCurrentPage(hash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.location.hash = page;
  };

  // Update browser tab title based on current page (i18n)
  useEffect(() => {
    const pageName = t(`sidebar.${currentPage}`);
    document.title = t('common.page_title', { page: pageName });
  }, [currentPage, t]);

  const { stats, loading: statsLoading, refresh: refreshStats } = useStats(dateRange);
  const { categories, domainCategories, loading: categoriesLoading, refresh: refreshCategories } = useCategories();
  const loading = statsLoading || categoriesLoading;

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--bg-secondary)' }}>
      <Sidebar currentPage={currentPage} onPageChange={handlePageChange} />
      
      {/* Main content - generous whitespace */}
      <main className="flex-1 min-h-screen" style={{ marginLeft: '240px', padding: '32px 48px' }}>
        {currentPage === 'dashboard' && (
          <div className="animate-in" style={{ maxWidth: '1100px' }}>
            {/* Page Header - Clean, minimal */}
            <header style={{ marginBottom: '32px' }}>
              <h1 className="type-title-1" style={{ color: 'var(--text-primary)', marginBottom: '4px' }}>
                {t('sidebar.dashboard')}
              </h1>
              <p className="type-subhead" style={{ color: 'var(--text-secondary)' }}>
                {t('dashboard.subtitle')}
              </p>
            </header>

            {/* Toolbar - subtle */}
            <div className="apple-card" style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
              <DateRangePicker
                startDate={dateRange.startDate}
                endDate={dateRange.endDate}
                onChange={(r) => setDateRange(r)}
              />
              <ExportButton
                stats={stats}
                categories={categories}
                domainCategories={domainCategories}
                dateRange={dateRange}
              />
            </div>

            {/* Stats Overview */}
            <StatsOverview stats={stats} loading={loading} />

            {/* Charts - generous spacing */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '24px', marginBottom: '24px' }}>
              <div className="apple-card">
                <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>
                  {t('dashboard.category_dist')}
                </h2>
                <div style={{ height: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CategoryPieChart stats={stats} loading={loading} />
                </div>
              </div>
              <div className="apple-card">
                <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>
                  {t('dashboard.site_dist')}
                </h2>
                <div style={{ height: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <DomainPieChart stats={stats} loading={loading} />
                </div>
              </div>
            </div>

            <CategoryBreakdown stats={stats} categories={categories} loading={loading} />
            <UncategorizedDomains
              stats={stats}
              categories={categories}
              domainCategories={domainCategories}
              onRefresh={() => { refreshStats(); refreshCategories(); }}
            />
          </div>
        )}

        {currentPage === 'settings' && (
          <div className="animate-in" style={{ maxWidth: '720px' }}>
            <SettingsPage
              categories={categories}
              domainCategories={domainCategories}
              stats={stats}
              onRefresh={() => { refreshStats(); refreshCategories(); }}
            />
          </div>
        )}

        {currentPage === 'analytics' && (
          <div className="animate-in" style={{ maxWidth: '1100px' }}>
            <AnalyticsPage
              categories={categories}
              domainCategories={domainCategories}
              dateRange={dateRange}
              onDateRangeChange={(r) => setDateRange(r)}
            />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
