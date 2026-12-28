import React from "react";
import {
  LayoutDashboard,
  Users,
  BarChart3,
  FileSpreadsheet,
  Building2,
  ShieldCheck,
  UserCircle2,
  LogOut,
  GraduationCap,
  ClipboardCheck,
  History,
} from "lucide-react";

export default function Sidebar({
  user,
  activePage,
  pendingCount = 0,
  onNavigate,
  onLogout,
  open,
  onClose,
}) {
  const isSuperAdmin = user.role === "super_admin";
  const isDistrictOfficer = user.role === "district_officer";
  const isItiAdmin = user.role === "iti_admin";

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, show: true },
    {
      id: "approvals",
      label: "Pending Requests",
      icon: ClipboardCheck,
      badge: pendingCount,
      show: true,
    },
    {
      id: "beneficiaries",
      label: isItiAdmin ? "My ITI Beneficiaries" : "All Beneficiaries",
      icon: GraduationCap,
      show: true,
    },
    {
      id: "comparison",
      label: "ITI & Course Analytics",
      icon: BarChart3,
      show: isDistrictOfficer || isSuperAdmin,
    },
    { id: "reports", label: "Reports & Exports", icon: FileSpreadsheet, show: true },
    { id: "audit", label: "Activity & Audit Log", icon: History, show: true },
  ];

  const adminItems = [
    { id: "itis", label: "Manage ITIs", icon: Building2, show: isSuperAdmin },
    { id: "users", label: "User & Role Access", icon: Users, show: isSuperAdmin },
    { id: "profile", label: "Account Settings", icon: UserCircle2, show: true },
  ];

  const handleNav = (id) => {
    onNavigate(id);
    onClose();
  };

  return (
    <>
      <div
        className={`sidebar-overlay ${open ? "open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <ShieldCheck size={22} />
          </div>
          <div className="brand-text">
            <strong>ITI ConnectX</strong>
            <span>KKH-37 Portal</span>
          </div>
        </div>

        <div className="sidebar-role-pill">
          <div className="role-label">{user.role_label}</div>
          <div className="role-scope">
            {isItiAdmin ? user.iti_short_name || user.iti_name : "All ITIs · Kanyakumari"}
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="nav-section-label">Workspace</div>
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activePage === item.id ? "active" : ""}`}
                  onClick={() => handleNav(item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="nav-badge" title={`${item.badge} pending verification`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

          <div className="nav-section-label">Administration</div>
          {adminItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activePage === item.id ? "active" : ""}`}
                  onClick={() => handleNav(item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="sidebar-footer">
          <div className="gov-badge">
            <Building2 size={15} />
            <span>Unified SC/ST Beneficiary Intelligence Platform</span>
          </div>
          <button type="button" className="logout-btn" onClick={onLogout}>
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
