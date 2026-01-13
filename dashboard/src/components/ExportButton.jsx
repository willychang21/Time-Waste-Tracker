import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

function ExportButton({ stats, categories, domainCategories, dateRange }) {
  const { t } = useTranslation();
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    if (!stats?.filteredRecords?.length) {
      alert(t('export.no_data'));
      return;
    }

    setExporting(true);

    try {
      const categoryMap = {};
      const getCategoryName = (cat) => {
        if (['waste', 'focus', 'uncategorized'].includes(cat?.id)) return t(`categories.${cat.id}`);
        return cat?.name;
      };
      if (categories) categories.forEach(c => categoryMap[c.id] = getCategoryName(c));

      const rows = [t('export.csv_headers')];
      stats.filteredRecords.sort((a, b) => a.date.localeCompare(b.date)).forEach(({ date, record }) => {
        if (record) {
          Object.keys(record).sort().forEach(domain => {
            const seconds = record[domain] || 0;
            const catId = domainCategories?.[domain];
            const catName = catId ? (categoryMap[catId] || t('common.uncategorized')) : t('common.uncategorized');
            rows.push(`${date},"${domain}",${catName},${seconds}`);
          });
        }
      });

      const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `time-tracker-${dateRange.startDate.toISOString().split('T')[0]}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      alert(t('export.failed'));
    } finally {
      setExporting(false);
    }
  };

  const hasData = stats?.filteredRecords?.length > 0;

  return (
    <button
      className="apple-btn apple-btn-secondary"
      onClick={handleExport}
      disabled={!hasData || exporting}
      style={{ opacity: !hasData || exporting ? 0.5 : 1 }}
    >
      {exporting ? (
        <>
          <span style={{ width: '14px', height: '14px', border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}></span>
          {t('export.exporting')}
        </>
      ) : (
        t('dashboard.export_csv')
      )}
    </button>
  );
}

export default ExportButton;
