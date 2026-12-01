import React from 'react';
import { PriceHistoryPoint } from '../types/pricing';

interface PriceTrendChartProps {
  points: PriceHistoryPoint[];
}

/**
 * 轻量 SVG 历史价格走势图
 */
export const PriceTrendChart: React.FC<PriceTrendChartProps> = ({ points }) => {
  if (points.length < 2) return null;

  const width = 320;
  const height = 96;
  const padX = 24;
  const padY = 18;

  const prices = points.map((p) => p.lowestPrice);
  const minVal = Math.min(...prices);
  const maxVal = Math.max(...prices);
  const span = Math.max(1, maxVal - minVal);

  const coords = points.map((p, i) => {
    const x = padX + (i / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((p.lowestPrice - minVal) / span) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`;

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height + 16}`} width="100%" height="112">
        <defs>
          <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF4D2D" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#FF4D2D" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#priceAreaGrad)" />
        <path d={linePath} fill="none" stroke="#FF4D2D" strokeWidth="2.4" strokeLinecap="round" />
        {coords.map((c, idx) => {
          const isLast = idx === coords.length - 1;
          return (
            <g key={c.date}>
              <circle
                cx={c.x}
                cy={c.y}
                r={isLast ? 4.5 : 3}
                fill={isLast ? '#FF4D2D' : '#FFFFFF'}
                stroke="#FF4D2D"
                strokeWidth="2"
              />
              {(isLast || idx === 0 || c.lowestPrice === minVal) && (
                <text
                  x={c.x}
                  y={Math.max(11, c.y - 8)}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill={isLast ? '#FF4D2D' : '#5C6578'}
                >
                  ¥{c.lowestPrice}
                </text>
              )}
              <text
                x={c.x}
                y={height + 11}
                textAnchor="middle"
                fontSize="9"
                fill="#8B95A7"
              >
                {c.date}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
