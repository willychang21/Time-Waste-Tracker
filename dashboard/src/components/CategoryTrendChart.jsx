import React, { useRef, useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import * as d3 from 'd3';
import { formatTime } from '../utils/chartConfig';
import './CategoryTrendChart.css';

function formatDateShort(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function CategoryTrendChart({ data, categories }) {
  const { t } = useTranslation();
  const svgRef = useRef(null);
  const containerRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);
  const [dimensions, setDimensions] = useState({ width: 500, height: 220 });

  const getCategoryName = (cat) => {
    if (!cat) return '';
    if (['waste', 'focus', 'uncategorized'].includes(cat.id)) {
      return t(`categories.${cat.id}`);
    }
    return cat.name;
  };

  // Process data for D3 stack
  const stackData = useMemo(() => {
    if (!data || data.length === 0 || !categories) return null;

    // Get all category IDs that have data
    const categoryIds = categories
      .filter(c => c.id !== 'uncategorized')
      .map(c => c.id);

    // Transform data for d3.stack
    const transformedData = data.map(day => {
      const row = { date: day.date, totalSeconds: day.totalSeconds };
      categoryIds.forEach(id => {
        const cat = day.categories.find(c => c.categoryId === id);
        row[id] = cat ? cat.seconds : 0;
      });
      return row;
    });

    // Create color map
    const colorMap = {};
    categories.forEach(cat => {
      colorMap[cat.id] = cat.color;
    });

    return { transformedData, categoryIds, colorMap };
  }, [data, categories]);

  // Handle resize
  useEffect(() => {
    if (!containerRef.current) return;

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width } = entry.contentRect;
        setDimensions({ width: Math.max(width - 20, 300), height: 220 });
      }
    });

    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  // Draw StreamGraph with D3
  useEffect(() => {
    if (!stackData || !svgRef.current) return;

    const { transformedData, categoryIds, colorMap } = stackData;
    const { width, height } = dimensions;
    const margin = { top: 20, right: 20, bottom: 40, left: 50 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // Clear previous
    d3.select(svgRef.current).selectAll('*').remove();

    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height);

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Scales
    const xScale = d3.scalePoint()
      .domain(transformedData.map(d => d.date))
      .range([0, innerWidth]);

    // Stack generator with wiggle offset for streamgraph
    const stack = d3.stack()
      .keys(categoryIds)
      .offset(d3.stackOffsetWiggle)
      .order(d3.stackOrderInsideOut);

    const series = stack(transformedData);

    // Y scale based on stacked data
    const yMin = d3.min(series, layer => d3.min(layer, d => d[0]));
    const yMax = d3.max(series, layer => d3.max(layer, d => d[1]));
    const yScale = d3.scaleLinear()
      .domain([yMin, yMax])
      .range([innerHeight, 0]);

    // Area generator with smooth curves
    const area = d3.area()
      .x(d => xScale(d.data.date))
      .y0(d => yScale(d[0]))
      .y1(d => yScale(d[1]))
      .curve(d3.curveCardinal.tension(0.5));

    // Draw streams
    g.selectAll('path.stream')
      .data(series)
      .join('path')
      .attr('class', 'stream')
      .attr('d', area)
      .attr('fill', d => colorMap[d.key] || '#888')
      .attr('opacity', 0.85)
      .style('cursor', 'pointer')
      .on('mousemove', function(event, d) {
        const [mouseX] = d3.pointer(event);
        const dates = transformedData.map(item => item.date);
        const xPositions = dates.map(date => xScale(date));
        
        // Find closest date
        let closestIdx = 0;
        let minDist = Infinity;
        xPositions.forEach((pos, i) => {
          const dist = Math.abs(pos - mouseX);
          if (dist < minDist) {
            minDist = dist;
            closestIdx = i;
          }
        });
        
        const dayData = transformedData[closestIdx];
        const catData = data[closestIdx]?.categories || [];
        
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          date: dayData.date,
          totalSeconds: dayData.totalSeconds,
          categories: catData.filter(c => c.seconds > 0).map(c => {
            const catInfo = categories.find(cat => cat.id === c.categoryId);
            return {
              name: getCategoryName(catInfo),
              seconds: c.seconds,
              color: c.color,
              percent: dayData.totalSeconds > 0 
                ? Math.round((c.seconds / dayData.totalSeconds) * 100) 
                : 0
            };
          })
        });
      })
      .on('mouseout', () => setTooltip(null));

    // X axis with date labels
    const xAxisG = g.append('g')
      .attr('transform', `translate(0,${innerHeight + 5})`);

    const tickInterval = Math.ceil(transformedData.length / 7);
    const tickDates = transformedData
      .filter((_, i) => i % tickInterval === 0 || i === transformedData.length - 1)
      .map(d => d.date);

    xAxisG.selectAll('text')
      .data(tickDates)
      .join('text')
      .attr('x', d => xScale(d))
      .attr('y', 15)
      .attr('text-anchor', 'middle')
      .attr('fill', 'var(--text-tertiary)')
      .attr('font-size', '11px')
      .text(d => formatDateShort(d));

  }, [stackData, dimensions, data, categories, getCategoryName]);

  if (!stackData) {
    return (
      <div className="apple-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <p className="type-body" style={{ color: 'var(--text-tertiary)' }}>{t('charts.no_category_trend_data')}</p>
      </div>
    );
  }

  return (
    <div className="apple-card">
      <h2 className="type-headline" style={{ color: 'var(--text-primary)', marginBottom: '16px' }}>
        {t('charts.category_trend_title')}
      </h2>
      
      <div 
        ref={containerRef} 
        className="streamgraph-container"
        onMouseLeave={() => setTooltip(null)}
      >
        <svg ref={svgRef} />
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div 
          className="streamgraph-tooltip"
          style={{
            position: 'fixed',
            left: tooltip.x + 10,
            top: tooltip.y - 10,
            transform: 'translateY(-100%)',
            backgroundColor: 'rgba(0,0,0,0.85)',
            color: 'white',
            padding: '12px 16px',
            borderRadius: '10px',
            minWidth: '160px',
            zIndex: 1000,
            pointerEvents: 'none'
          }}
        >
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            marginBottom: '8px', 
            paddingBottom: '6px', 
            borderBottom: '1px solid rgba(255,255,255,0.2)' 
          }}>
            <span className="type-footnote" style={{ fontWeight: 500 }}>
              {formatDateShort(tooltip.date)}
            </span>
            <span className="type-footnote" style={{ opacity: 0.8 }}>
              {formatTime(tooltip.totalSeconds)}
            </span>
          </div>
          {tooltip.categories.map((cat, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
              <span style={{ 
                width: '8px', 
                height: '8px', 
                borderRadius: '2px', 
                backgroundColor: cat.color,
                flexShrink: 0
              }}></span>
              <span className="type-caption" style={{ flex: 1, opacity: 0.9 }}>{cat.name}</span>
              <span className="type-caption" style={{ opacity: 0.7 }}>{formatTime(cat.seconds)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Legend */}
      <div style={{ 
        display: 'flex', 
        flexWrap: 'wrap', 
        justifyContent: 'center', 
        gap: '16px', 
        marginTop: '12px', 
        paddingTop: '12px', 
        borderTop: '1px solid rgba(0,0,0,0.04)' 
      }}>
        {categories.filter(c => c.id !== 'uncategorized').map(cat => (
          <span key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ 
              width: '10px', 
              height: '10px', 
              borderRadius: '2px', 
              backgroundColor: cat.color 
            }}></span>
            <span className="type-caption" style={{ color: 'var(--text-secondary)' }}>
              {getCategoryName(cat)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default CategoryTrendChart;
