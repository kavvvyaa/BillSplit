import React, { useState } from "react";
import { useTheme } from "../../context/ThemeContext";

const CATEGORY_COLORS = [
  "#5B46F6", // Food & Dining - Purple
  "#10B981", // Travel - Emerald
  "#F59E0B", // Stay / Accommodation - Amber
  "#EC4899", // Shopping - Pink
  "#3B82F6", // Groceries - Blue
  "#8B5CF6", // Entertainment - Violet
  "#64748B", // Others - Slate
];

const DonutChart = ({ data = [], size = 200, strokeWidth = 32, centerLabel = "Total" }) => {
  const { formatCurrency } = useTheme();
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const total = data.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  if (total === 0 || data.length === 0) {
    return (
      <div
        style={{
          width: size,
          height: size,
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "50%",
          border: `${strokeWidth}px solid var(--border-color)`,
          color: "var(--text-muted)",
          fontSize: "12px",
          fontWeight: 600,
        }}
      >
        No Data
      </div>
    );
  }

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let accumulatedAngle = 0;

  return (
    <div style={{ position: "relative", width: size, height: size, margin: "0 auto" }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {data.map((item, index) => {
          const slicePercentage = item.amount / total;
          const strokeDasharray = `${slicePercentage * circumference} ${circumference}`;
          const strokeDashoffset = -accumulatedAngle * circumference;
          accumulatedAngle += slicePercentage;

          const isHovered = hoveredIndex === index;
          const color = item.color || CATEGORY_COLORS[index % CATEGORY_COLORS.length];

          return (
            <circle
              key={index}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke={color}
              strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              style={{
                transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                cursor: "pointer",
                transform: "rotate(-90deg)",
                transformOrigin: "50% 50%",
              }}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
            />
          );
        })}
      </svg>

      {/* Center Label */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 500 }}>
          {hoveredIndex !== null ? data[hoveredIndex].category : centerLabel}
        </span>
        <span style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-main)", marginTop: "2px" }}>
          {hoveredIndex !== null
            ? formatCurrency(data[hoveredIndex].amount)
            : formatCurrency(total)}
        </span>
      </div>
    </div>
  );
};

export default DonutChart;
