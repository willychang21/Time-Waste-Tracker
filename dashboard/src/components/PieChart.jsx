import React from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Pie } from 'react-chartjs-2';
import { getPieChartOptions } from '../utils/chartConfig';

ChartJS.register(ArcElement, Tooltip, Legend);

/**
 * Unified PieChart component with fixed size
 * All charts use same dimensions for consistency
 */
function PieChart({ data, options = {}, emptyMessage = '無資料', size = 160 }) {
  const hasData = data?.datasets?.[0]?.data?.some(v => v > 0);

  if (!hasData) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        width: `${size}px`,
        height: `${size}px`,
        color: 'var(--text-tertiary)',
        fontSize: '14px'
      }}>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  const chartOptions = {
    ...getPieChartOptions(options),
    maintainAspectRatio: true,
    responsive: false // Turn off responsive to use fixed size
  };

  return (
    <div style={{ 
      width: `${size}px`, 
      height: `${size}px`
    }}>
      <Pie data={data} options={chartOptions} width={size} height={size} />
    </div>
  );
}

export default PieChart;
