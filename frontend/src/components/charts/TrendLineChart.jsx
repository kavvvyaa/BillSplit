import React, { useState } from "react";
import { useTheme } from "../../context/ThemeContext";

const TrendLineChart = ({
  data = [],
  height = 200,
  color = "#5B46F6",
}) => {
  const { formatCurrency } = useTheme();
  const [hoveredPoint, setHoveredPoint] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div
        style={{
          height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--text-muted)",
          fontSize: "13px",
        }}
      >
        No Spending Data Available
      </div>
    );
  }

  const width = 500;
  const padding = { top: 20, right: 25, bottom: 35, left: 45 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const values = data.map((d) => Number(d.value || 0));
  const rawMax = Math.max(...values, 0);
  const maxValue = rawMax > 0 ? rawMax * 1.15 : 100;
  const minValue = 0;

  // Calculate coordinates for points
  const points = data.map((d, index) => {
    let x;
    if (data.length === 1) {
      x = padding.left + chartWidth / 2;
    } else {
      x = padding.left + (index / (data.length - 1)) * chartWidth;
    }
    const val = Number(d.value || 0);
    const y =
      padding.top + chartHeight - ((val - minValue) / (maxValue - minValue)) * chartHeight;
    return { x, y, ...d, value: val };
  });

  // Generate SVG path for line and area
  let linePath = "";
  let areaPath = "";

  if (points.length === 1) {
    const pt = points[0];
    linePath = `M ${padding.left},${pt.y} L ${width - padding.right},${pt.y}`;
    areaPath = `M ${padding.left},${pt.y} L ${width - padding.right},${pt.y} L ${width - padding.right},${
      padding.top + chartHeight
    } L ${padding.left},${padding.top + chartHeight} Z`;
  } else {
    linePath = points.reduce((path, point, index) => {
      return index === 0
        ? `M ${point.x},${point.y}`
        : `${path} L ${point.x},${point.y}`;
    }, "");

    areaPath = `${linePath} L ${points[points.length - 1].x},${
      padding.top + chartHeight
    } L ${points[0].x},${padding.top + chartHeight} Z`;
  }

  const formatAxisAmount = (val) => {
    if (val >= 1000) {
      return `₹${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
    }
    return `₹${Math.round(val)}`;
  };

  return (
    <div style={{ position: "relative", width: "100%", height }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: "100%", overflow: "visible" }}
      >
        <defs>
          <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.25" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Background horizontal grid lines */}
        {[0, 0.5, 1].map((ratio, i) => {
          const y = padding.top + chartHeight * (1 - ratio);
          const axisValue = minValue + (maxValue - minValue) * ratio;
          return (
            <g key={i}>
              <line
                x1={padding.left}
                y1={y}
                x2={width - padding.right}
                y2={y}
                stroke="var(--border-color)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padding.left - 8}
                y={y + 4}
                fill="var(--text-subtle)"
                fontSize="10"
                textAnchor="end"
              >
                {formatAxisAmount(axisValue)}
              </text>
            </g>
          );
        })}

        {/* Area fill */}
        <path d={areaPath} fill="url(#trendGradient)" />

        {/* Line */}
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Data points & X axis labels */}
        {points.map((point, index) => (
          <g key={index}>
            <circle
              cx={point.x}
              cy={point.y}
              r={hoveredPoint === index ? 6 : 4}
              fill="var(--bg-card)"
              stroke={color}
              strokeWidth="2.5"
              style={{
                cursor: "pointer",
                transition: "r 0.2s ease",
              }}
              onMouseEnter={() => setHoveredPoint(index)}
              onMouseLeave={() => setHoveredPoint(null)}
            />
            <text
              x={point.x}
              y={height - 10}
              fill="var(--text-muted)"
              fontSize="11"
              textAnchor="middle"
              fontWeight="500"
            >
              {point.label}
            </text>
          </g>
        ))}
      </svg>

      {/* Tooltip on point hover */}
      {hoveredPoint !== null && (
        <div
          style={{
            position: "absolute",
            left: `${(points[hoveredPoint].x / width) * 100}%`,
            top: `${(points[hoveredPoint].y / height) * 100}%`,
            transform: "translate(-50%, -125%)",
            backgroundColor: "var(--text-main)",
            color: "var(--text-inverse)",
            padding: "4px 8px",
            borderRadius: "6px",
            fontSize: "11px",
            fontWeight: 700,
            whiteSpace: "nowrap",
            boxShadow: "var(--shadow-md)",
            pointerEvents: "none",
            zIndex: 10,
          }}
        >
          {points[hoveredPoint].label}: {formatCurrency(points[hoveredPoint].value)}
        </div>
      )}
    </div>
  );
};

export default TrendLineChart;
