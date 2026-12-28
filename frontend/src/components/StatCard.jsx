import React from "react";

export default function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = "#2589d8",
  iconBg = "#e3f0fc",
  iconColor = "#1d70b8",
}) {
  return (
    <div
      className="stat-card"
      style={{
        "--accent": accent,
        "--icon-bg": iconBg,
        "--icon-color": iconColor,
      }}
    >
      <div className="stat-card-top">
        <div>
          <div className="stat-label">{label}</div>
          <div className="stat-value">{value}</div>
        </div>
        {Icon && (
          <div className="stat-icon">
            <Icon size={21} />
          </div>
        )}
      </div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}
