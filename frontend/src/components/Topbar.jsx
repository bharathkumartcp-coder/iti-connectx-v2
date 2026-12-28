import React, { useEffect, useRef, useState } from "react";
import { Menu, Bell, ArrowRight } from "lucide-react";
import { formatCurrency, getInitials, getRoleShortLabel } from "../utils/format.js";

const PAGE_META = {
  dashboard: {
    title: "Intelligence Dashboard",
    subtitle: "Live beneficiary analytics computed directly from MySQL",
  },
  approvals: {
    title: "Pending Requests & Approvals",
    subtitle: "Verify, approve, hold, or disburse SC/ST student beneficiary requests",
  },
  beneficiaries: {
    title: "Beneficiary Registry",
    subtitle: "Manage, search, filter and verify SC/ST student records",
  },
  comparison: {
    title: "ITI & Course Comparison",
    subtitle: "Cross-institute comparison across courses, SC/ST categories and capacity",
  },
  reports: {
    title: "Reports & Data Exports",
    subtitle: "Download Excel-compatible CSV summaries and detailed records",
  },
  audit: {
    title: "Activity & Audit Trail",
    subtitle: "Timestamped verification, disbursement, and account history",
  },
  itis: {
    title: "ITI Account Management",
    subtitle: "Create, update and monitor participating Industrial Training Institutes",
  },
  users: {
    title: "User & Role Management",
    subtitle: "Provision accounts and enforce role-based access control",
  },
  profile: {
    title: "Account & Security",
    subtitle: "Review your profile scope and update your password",
  },
};

export default function Topbar({
  user,
  activePage,
  notifications,
  onOpenMenu,
  onOpenProfile,
  onOpenApprovals,
}) {
  const meta = PAGE_META[activePage] || PAGE_META.dashboard;
  const [notifOpen, setNotifOpen] = useState(false);
  const popRef = useRef(null);

  const pendingCount = notifications?.pending_count || 0;
  const pendingPreview = notifications?.pending_preview || [];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div className="topbar-title">
          <h1>{meta.title}</h1>
          <p>{meta.subtitle}</p>
        </div>
      </div>

      <div className="topbar-right">
        <div className="live-indicator" title="Connected to centralized MySQL database">
          <span className="live-dot" />
          <span>MySQL Live</span>
        </div>

        <div className="notif-wrap" ref={popRef}>
          <button
            type="button"
            className="notif-btn"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="Pending verification notifications"
            title="Pending Requests & Alerts"
          >
            <Bell size={18} />
            {pendingCount > 0 && (
              <span className="notif-dot-count">
                {pendingCount > 99 ? "99+" : pendingCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="notif-popover">
              <div className="notif-header">
                <strong>Pending Requests</strong>
                <span className="badge badge-pending">{pendingCount} Waiting</span>
              </div>
              <div className="notif-list">
                {pendingPreview.length === 0 ? (
                  <div className="notif-item" style={{ textAlign: "center", padding: "20px 16px" }}>
                    <strong>All caught up!</strong>
                    <span>No pending requests awaiting verification.</span>
                  </div>
                ) : (
                  pendingPreview.map((item) => (
                    <div key={item.id} className="notif-item">
                      <strong>
                        {item.name} ({item.category})
                      </strong>
                      <span>
                        {item.iti_short_name} · {item.course} · {formatCurrency(item.scholarship_amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="notif-footer">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ width: "100%" }}
                  onClick={() => {
                    setNotifOpen(false);
                    onOpenApprovals();
                  }}
                >
                  Open Approval Queue
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="user-chip"
          onClick={onOpenProfile}
          title="Open account settings"
        >
          <div className="avatar">{getInitials(user.full_name)}</div>
          <div className="user-chip-info">
            <strong>{user.full_name}</strong>
            <span>
              {getRoleShortLabel(user.role)}
              {user.iti_short_name ? ` · ${user.iti_short_name}` : ""}
            </span>
          </div>
        </button>
      </div>
    </header>
  );
}
