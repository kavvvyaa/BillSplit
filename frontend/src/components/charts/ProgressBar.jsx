import React from "react";

const ProgressBar = ({
  value = 0,
  max = 100,
  height = 8,
  color = "var(--primary)",
  backgroundColor = "var(--border-color)",
  showLabel = false,
  label = "",
}) => {
  const percentage = Math.min(Math.max((value / (max || 1)) * 100, 0), 100);

  return (
    <div className="w-full">
      {showLabel && (
        <div className="flex justify-between items-center mb-1" style={{ fontSize: "12px" }}>
          <span className="text-muted">{label}</span>
          <span className="font-semibold">{Math.round(percentage)}%</span>
        </div>
      )}
      <div
        style={{
          width: "100%",
          height: `${height}px`,
          backgroundColor,
          borderRadius: "var(--radius-full)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${percentage}%`,
            height: "100%",
            backgroundColor: color,
            borderRadius: "var(--radius-full)",
            transition: "width 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
        />
      </div>
    </div>
  );
};

export default ProgressBar;
