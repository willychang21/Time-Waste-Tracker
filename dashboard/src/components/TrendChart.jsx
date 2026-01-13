import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatTime } from '../utils/chartConfig';

function formatDate(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function TrendChart({ data, comparison }) {
  const { t } = useTranslation();
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [showComparison, setShowComparison] = useState(true);

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return null;

    const padding = { top: 24, right: 24, bottom: 48, left: 56 };
    const width = 480;
    const height = 200;
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const currentMax = Math.max(...data.map(d => d.totalSeconds), 1);
    const prevMax = comparison?.prevTrend ? Math.max(...comparison.prevTrend.map(d => d.totalSeconds), 1) : 0;
    const maxValue = Math.max(currentMax, prevMax, 60);

    const xStep = chartWidth / Math.max(data.length - 1, 1);
    const points = data.map((d, i) => ({
      x: padding.left + i * xStep,
      y: padding.top + chartHeight - (d.totalSeconds / maxValue) * chartHeight,
      data: d,
      index: i
    }));

    let prevPoints = [];
    if (comparison?.prevTrend && showComparison) {
      const prevXStep = chartWidth / Math.max(comparison.prevTrend.length - 1, 1);
      prevPoints = comparison.prevTrend.map((d, i) => ({
        x: padding.left + i * prevXStep,
        y: padding.top + chartHeight - (d.totalSeconds / maxValue) * chartHeight
      }));
    }

    return { points, prevPoints, maxValue, width, height, padding, chartHeight };
  }, [data, comparison, showComparison]);

  if (!chartData) {
    return (
      <div className="apple-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <p className="type-body" style={{ color: 'var(--text-tertiary)' }}>{t('charts.no_trend_data')}</p>
      </div>
    );
  }

  const { points, prevPoints, width, height, padding, chartHeight, maxValue } = chartData;
  const currentPath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const prevPath = prevPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  const yTicks = [0, 0.5, 1].map(pct => ({
    value: maxValue * pct,
    y: padding.top + chartHeight - pct * chartHeight,
    label: formatTime(maxValue * pct)
  }));

  return (
    <div className="apple-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 className="type-headline" style={{ color: 'var(--text-primary)' }}>{t('charts.trend_title')}</h2>
        {comparison && (
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <input type="checkbox" checked={showComparison} onChange={(e) => setShowComparison(e.target.checked)} style={{ width: '16px', height: '16px' }} />
            <span className="type-caption" style={{ color: 'var(--text-secondary)' }}>{t('charts.compare_prev')}</span>
          </label>
        )}
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', minWidth: '400px', height: 'auto' }}>
          {yTicks.map((tick, i) => (
            <g key={i}>
              <line x1={padding.left} y1={tick.y} x2={width - padding.right} y2={tick.y} stroke="rgba(0,0,0,0.06)" strokeWidth={1} />
              <text x={padding.left - 8} y={tick.y + 4} fill="#86868b" fontSize={11} textAnchor="end" fontFamily="-apple-system, system-ui">{tick.label}</text>
            </g>
          ))}
          {points.map((p, i) => (i % Math.ceil(points.length / 7) === 0 || i === points.length - 1) && (
            <text key={i} x={p.x} y={height - 16} fill="#86868b" fontSize={11} textAnchor="middle" fontFamily="-apple-system, system-ui">{formatDate(p.data.date)}</text>
          ))}
          {prevPath && showComparison && <path d={prevPath} stroke="#a1a1a6" strokeWidth={1.5} strokeDasharray="4 3" fill="none" />}
          <path d={currentPath} stroke="#007AFF" strokeWidth={2} fill="none" />
          {points.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={hoveredIndex === i ? 5 : 3} fill="#007AFF" stroke="white" strokeWidth={2} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoveredIndex(i)} onMouseLeave={() => setHoveredIndex(null)} />
          ))}
          {hoveredIndex !== null && points[hoveredIndex] && (
            <g>
              <rect x={points[hoveredIndex].x - 50} y={points[hoveredIndex].y - 44} width={100} height={36} rx={8} fill="rgba(0,0,0,0.8)" />
              <text x={points[hoveredIndex].x} y={points[hoveredIndex].y - 28} fill="white" fontSize={11} textAnchor="middle" fontFamily="-apple-system">{formatDate(points[hoveredIndex].data.date)}</text>
              <text x={points[hoveredIndex].x} y={points[hoveredIndex].y - 14} fill="white" fontSize={13} fontWeight={500} textAnchor="middle" fontFamily="-apple-system">{points[hoveredIndex].data.formattedTime}</text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

export default TrendChart;
