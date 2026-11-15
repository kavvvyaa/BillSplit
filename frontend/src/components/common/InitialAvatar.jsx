import React from "react";

const InitialAvatar = ({ name = "User", size = "md", className = "" }) => {
  const getInitial = (str) => {
    if (!str || typeof str !== "string") return "U";
    const trimmed = str.trim();
    return trimmed.charAt(0).toUpperCase();
  };

  // Deterministic color selection from string
  const getColorIndex = (str) => {
    if (!str || typeof str !== "string") return 0;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash) % 8;
  };

  const initial = getInitial(name);
  const colorIndex = getColorIndex(name);

  return (
    <div
      className={`initial-avatar avatar-${size} avatar-color-${colorIndex} ${className}`}
      title={name}
    >
      {initial}
    </div>
  );
};

export default InitialAvatar;
