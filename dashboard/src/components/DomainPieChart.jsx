import React, { useMemo } from "react";
import PieChart from "./PieChart";
import { useTranslation } from "react-i18next";
import { createPieChartData, formatTime, CHART_COLORS } from "../utils/chartConfig";

/**
 * 網域時間分佈圓餅圖
 * - Legend 顯示網域名稱 + 時間
 * - Hover 顯示網域名稱 + 百分比
 */
function DomainPieChart({ stats, loading, maxDomains = 10 }) {
  const { t } = useTranslation();
  const chartData = useMemo(() => {
    if (!stats?.domainStats?.length) return null;

    const sortedStats = [...stats.domainStats].sort((a, b) => b.seconds - a.seconds);
    let displayStats = sortedStats.slice(0, maxDomains);

    if (sortedStats.length > maxDomains) {
      const otherSeconds = sortedStats.slice(maxDomains).reduce((sum, s) => sum + s.seconds, 0);
      if (otherSeconds > 0) {
        displayStats.push({ domain: t('categories.other'), seconds: otherSeconds });
      }
    }

    const filteredStats = displayStats.filter(s => s.seconds > 0);
    if (filteredStats.length === 0) return null;

    const labels = filteredStats.map(s => s.domain);
    const data = filteredStats.map(s => s.seconds);

    return createPieChartData(labels, data);
  }, [stats, maxDomains]);

  // Legend items with name + time
  const legendItems = useMemo(() => {
    if (!stats?.domainStats?.length) return [];
    const sortedStats = [...stats.domainStats].sort((a, b) => b.seconds - a.seconds);
    let displayStats = sortedStats.slice(0, maxDomains);
    if (sortedStats.length > maxDomains) {
      const otherSeconds = sortedStats.slice(maxDomains).reduce((sum, s) => sum + s.seconds, 0);
      if (otherSeconds > 0) displayStats.push({ domain: t('categories.other'), seconds: otherSeconds });
    }
    return displayStats.filter(s => s.seconds > 0).map((s, i) => ({
      name: s.domain,
      time: formatTime(s.seconds),
      color: CHART_COLORS[i % CHART_COLORS.length]
    }));
  }, [stats, maxDomains]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '160px', height: '160px' }}>
        <p style={{ color: 'var(--text-tertiary)', fontSize: '14px' }}>載入中...</p>
      </div>
    );
  }

  if (!chartData) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '160px', height: '160px' }}>
        <p style={{ color: 'var(--text-tertiary)', fontSize: '14px' }}>尚無資料</p>
      </div>
    );
  }

  // Hover shows: domain name + percentage (no time)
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
      {/* Legend shows: domain name + time */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxWidth: '140px' }}>
        {legendItems.slice(0, 6).map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ 
              width: '10px', 
              height: '10px', 
              borderRadius: '2px', 
              backgroundColor: item.color,
              flexShrink: 0
            }}></span>
            <span className="type-caption" style={{ 
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1
            }}>{item.name}</span>
            <span className="type-caption" style={{ 
              color: 'var(--text-secondary)',
              flexShrink: 0
            }}>{item.time}</span>
          </div>
        ))}
        {legendItems.length > 6 && (
          <span className="type-caption" style={{ color: 'var(--text-tertiary)' }}>
            +{legendItems.length - 6} {t('charts.website_count_simple', {defaultValue: 'Sites'})}
          </span>
        )}
      </div>
    </div>
  );
}

export default DomainPieChart;
