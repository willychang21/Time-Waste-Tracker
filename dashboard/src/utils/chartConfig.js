/**
 * Chart.js 配置 - Apple HIG 風格
 */

// 柔和的配色（非高飽和）
export const CHART_COLORS = [
  '#5AC8FA', // 柔和藍
  '#FF9500', // 柔和橙
  '#34C759', // 柔和綠
  '#AF52DE', // 柔和紫
  '#FF3B30', // 柔和紅（用於警示，但不刺眼）
  '#007AFF', // 標準藍
  '#FFCC00', // 柔和黃
  '#5856D6', // 靛藍
  '#FF2D55', // 粉紅
  '#00C7BE', // 青色
];

import i18n from '../i18n';

export function formatTime(seconds) {
  if (!seconds || seconds < 0) return i18n.t('common.0_seconds');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hours > 0) return `${hours} ${i18n.t('common.hours_short')} ${minutes} ${i18n.t('common.minutes_short')}`;
  if (minutes > 0) return `${minutes} ${i18n.t('common.minutes_short')} ${secs} ${i18n.t('common.seconds_short')}`;
  return `${secs} ${i18n.t('common.seconds_short')}`;
}

export function getPieChartOptions(customOptions = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#86868b',
          padding: 16,
          font: {
            size: 12,
            family: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif"
          },
          usePointStyle: true,
          pointStyle: 'circle'
        }
      },
      tooltip: {
        backgroundColor: 'rgba(255, 255, 255, 0.96)',
        titleColor: '#1d1d1f',
        bodyColor: '#1d1d1f',
        borderColor: 'rgba(0, 0, 0, 0.08)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
        displayColors: true,
        callbacks: {
          label: function(context) {
            const value = context.raw || 0;
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = total > 0 ? (value / total) * 100 : 0;
            return ` ${context.label}: ${formatTime(value)} (${percentage.toFixed(1)}%)`;
          }
        }
      }
    },
    ...customOptions
  };
}

export function createPieChartData(labels, data, colors = null) {
  const backgroundColors = colors || labels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]);
  
  return {
    labels,
    datasets: [{
      data,
      backgroundColor: backgroundColors,
      borderColor: '#ffffff',
      borderWidth: 2,
      hoverOffset: 4
    }]
  };
}
