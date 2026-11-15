import React, { useState, useRef, useEffect } from "react";
import { useTheme } from "../../context/ThemeContext";
import { ChevronLeft, ChevronRight } from "lucide-react";

const SpendingBarChart = ({
  data = [],
  height = 200,
  barColor = "#5B46F6",
  hoverBarColor = "#4332D6",
  totalSpent = undefined,
}) => {
  const { formatCurrency } = useTheme();
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const scrollContainerRef = useRef(null);

  const isScrollable = data.length > 10;

  // Auto-scroll to the end (most recent dates) when data updates
  useEffect(() => {
    if (scrollContainerRef.current && isScrollable) {
      scrollContainerRef.current.scrollTo({
        left: scrollContainerRef.current.scrollWidth,
        behavior: "smooth",
      });
    }
  }, [data.length, isScrollable]);

  const handleScroll = (direction) => {
    if (scrollContainerRef.current) {
      const scrollAmount = 240;
      scrollContainerRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  if (!data || data.length === 0) {
    return (
      <div
        style={{
          height: `${height}px`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--text-muted)",
          fontSize: "13px",
        }}
      >
        No expenses found for this period.
      </div>
    );
  }

  // Calculate width proportional to data points
  const width = Math.max(480, data.length * (data.length > 15 ? 40 : 54));
  const padding = { top: 20, right: 20, bottom: 35, left: 50 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const values = data.map((d) => Number(d.value || 0));
  const rawMax = Math.max(...values, 0);
  const maxValue = rawMax > 0 ? rawMax * 1.15 : 100;
  const minValue = 0;

  // Spacing and bar width calculation
  const totalBars = data.length;
  const slotWidth = chartWidth / totalBars;
  const barWidth = Math.min(Math.max(slotWidth * 0.55, 12), 36);

  const formatAxisAmount = (val) => {
    if (val >= 100000) {
      return `₹${(val / 100000).toFixed(1)}L`;
    }
    if (val >= 1000) {
      return `₹${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
    }
    return `₹${Math.round(val)}`;
  };

  return (
    <div style={{ width: "100%", maxWidth: "100%", display: "flex", flexDirection: "column" }}>
      {/* Horizontally scrollable chart viewport */}
      <div
        ref={scrollContainerRef}
        style={{
          position: "relative",
          width: "100%",
          maxWidth: "100%",
          overflowX: isScrollable ? "auto" : "hidden",
          overflowY: "hidden",
          paddingBottom: "4px",
          scrollbarWidth: "thin",
          scrollbarColor: "var(--border-subtle) transparent",
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{
            width: isScrollable ? `${width}px` : "100%",
            height: `${height}px`,
            minWidth: isScrollable ? `${width}px` : "100%",
            overflow: "visible",
            display: "block",
          }}
        >
          <defs>
            <linearGradient id="barGradientLight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={barColor} stopOpacity="1" />
              <stop offset="100%" stopColor={barColor} stopOpacity="0.82" />
            </linearGradient>
            <linearGradient id="barGradientHover" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={hoverBarColor} stopOpacity="1" />
              <stop offset="100%" stopColor={hoverBarColor} stopOpacity="0.95" />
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
                  opacity="0.8"
                />
                <text
                  x={padding.left - 8}
                  y={y + 4}
                  fill="var(--text-subtle)"
                  fontSize="11"
                  fontWeight="500"
                  textAnchor="end"
                >
                  {formatAxisAmount(axisValue)}
                </text>
              </g>
            );
          })}

          {/* Baseline */}
          <line
            x1={padding.left}
            y1={padding.top + chartHeight}
            x2={width - padding.right}
            y2={padding.top + chartHeight}
            stroke="var(--border-color)"
            strokeWidth="1.5"
          />

          {/* Vertical Bars */}
          {data.map((item, index) => {
            const val = Number(item.value || 0);
            const x = padding.left + index * slotWidth + (slotWidth - barWidth) / 2;
            const barHeightRatio = (val - minValue) / (maxValue - minValue);
            const calculatedHeight = Math.max(barHeightRatio * chartHeight, val > 0 ? 4 : 2);
            const y = padding.top + chartHeight - calculatedHeight;
            const isHovered = hoveredIndex === index;

            return (
              <g
                key={index}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                {/* Invisible touch/hover target */}
                <rect
                  x={padding.left + index * slotWidth}
                  y={padding.top}
                  width={slotWidth}
                  height={chartHeight + 25}
                  fill="transparent"
                />

                {/* Background highlight column on hover */}
                {isHovered && (
                  <rect
                    x={padding.left + index * slotWidth + 2}
                    y={padding.top}
                    width={slotWidth - 4}
                    height={chartHeight}
                    fill={barColor}
                    opacity="0.06"
                    rx="6"
                  />
                )}

                {/* The Bar */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={calculatedHeight}
                  rx={Math.min(barWidth / 3, 5)}
                  ry={Math.min(barWidth / 3, 5)}
                  fill={
                    val === 0
                      ? "var(--border-color)"
                      : isHovered
                      ? "url(#barGradientHover)"
                      : "url(#barGradientLight)"
                  }
                  style={{
                    transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                    filter:
                      isHovered && val > 0
                        ? "drop-shadow(0 4px 6px rgba(91, 70, 246, 0.35))"
                        : "none",
                  }}
                />

                {/* X-axis Label */}
                <text
                  x={x + barWidth / 2}
                  y={height - 8}
                  fill={isHovered ? "var(--primary)" : "var(--text-muted)"}
                  fontSize={data.length > 20 ? "10" : "11"}
                  fontWeight={isHovered ? "700" : "500"}
                  textAnchor="middle"
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip positioned cleanly in the vertical middle */}
        {hoveredIndex !== null && data[hoveredIndex] && (
          <div
            style={{
              position: "absolute",
              left: `${
                padding.left +
                hoveredIndex * slotWidth +
                slotWidth / 2
              }px`,
              top: `${padding.top + chartHeight / 2}px`,
              transform: "translate(-50%, -50%)",
              backgroundColor: "var(--text-main)",
              color: "var(--text-inverse)",
              padding: "8px 14px",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
              whiteSpace: "nowrap",
              boxShadow: "0 8px 20px rgba(0,0,0,0.22)",
              pointerEvents: "none",
              zIndex: 30,
              transition: "left 0.1s ease",
            }}
          >
            <div style={{ fontSize: "11px", opacity: 0.85, marginBottom: "2px" }}>
              {data[hoveredIndex].fullDate || data[hoveredIndex].label}
            </div>
            <div style={{ fontSize: "13px", fontWeight: 700 }}>
              Total spending: {formatCurrency(data[hoveredIndex].value)}
            </div>
          </div>
        )}
      </div>

      {/* Footer Section: Total in selected period + Scroll timeline buttons */}
      <div
        style={{
          borderTop: "1px solid var(--border-subtle)",
          marginTop: "10px",
          paddingTop: "10px",
        }}
      >
        {/* Row 1: Total Amount */}
        {totalSpent !== undefined && (
          <div className="flex justify-between items-center" style={{ fontSize: "13px" }}>
            <span className="text-muted">Total in selected period</span>
            <span className="font-bold text-main" style={{ fontSize: "14px" }}>
              {formatCurrency(totalSpent)}
            </span>
          </div>
        )}

        {/* Row 2: Scroll Navigation Controls (well padded above card bottom border) */}
        {isScrollable && (
          <div
            className="flex justify-between items-center"
            style={{
              marginTop: "8px",
              paddingBottom: "2px",
            }}
          >
            <span className="text-muted" style={{ fontSize: "11px" }}>
              Timeline contains {data.length} days
            </span>

            <div className="flex items-center gap-2">
              <span className="text-muted" style={{ fontSize: "11px" }}>
                Scroll:
              </span>
              <button
                type="button"
                className="btn-icon-only"
                style={{
                  width: "24px",
                  height: "24px",
                  borderRadius: "6px",
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-main)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                title="Scroll Left"
                onClick={() => handleScroll("left")}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="btn-icon-only"
                style={{
                  width: "24px",
                  height: "24px",
                  borderRadius: "6px",
                  backgroundColor: "var(--bg-subtle)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-main)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                title="Scroll Right"
                onClick={() => handleScroll("right")}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SpendingBarChart;
