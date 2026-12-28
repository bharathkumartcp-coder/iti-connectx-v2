import React, { useCallback, useEffect, useState } from "react";
import { api } from "./api/client.js";
import { useAuth } from "./context/AuthContext.jsx";
import { useToast } from "./context/ToastContext.jsx";
import Sidebar from "./components/Sidebar.jsx";
import Topbar from "./components/Topbar.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ApprovalsPage from "./pages/ApprovalsPage.jsx";
import BeneficiariesPage from "./pages/BeneficiariesPage.jsx";
import ItiComparisonPage from "./pages/ItiComparisonPage.jsx";
import ReportsPage from "./pages/ReportsPage.jsx";
import AuditLogPage from "./pages/AuditLogPage.jsx";
import ItiManagementPage from "./pages/ItiManagementPage.jsx";
import UserManagementPage from "./pages/UserManagementPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";

export default function App() {
  const { user, loading, logout } = useAuth();
  const toast = useToast();
  const [activePage, setActivePage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [createTrigger, setCreateTrigger] = useState(0);
  const [notifications, setNotifications] = useState({
    pending_count: 0,
    approved_count: 0,
    hold_count: 0,
    pending_preview: [],
  });

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get("/audit-logs/notifications");
      setNotifications(res);
    } catch {
      // silent refresh failure
    }
  }, [user]);

  const handleQueueChanged = useCallback((res) => {
    if (res) setNotifications(res);
  }, []);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications, activePage]);

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p style={{ fontWeight: 500 }}>Loading ITI ConnectX...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const isSuperAdmin = user.role === "super_admin";
  const isItiAdmin = user.role === "iti_admin";

  const handleNavigate = (page) => {
    if ((page === "itis" || page === "users") && !isSuperAdmin) {
      toast.error("Access denied. Super Administrator role required.");
      return;
    }
    if (page === "comparison" && isItiAdmin) {
      toast.error("Cross-ITI comparison is restricted to District Officers and Super Admins.");
      return;
    }
    setActivePage(page);
  };

  const handleQuickAdd = () => {
    setActivePage("beneficiaries");
    setCreateTrigger((n) => n + 1);
  };

  const handleLogout = async () => {
    await logout();
    setActivePage("dashboard");
    setNotifications({ pending_count: 0, approved_count: 0, hold_count: 0, pending_preview: [] });
    toast.info("You have been signed out.");
  };

  const renderPage = () => {
    switch (activePage) {
      case "approvals":
        return (
          <ApprovalsPage
            user={user}
            onQueueChanged={handleQueueChanged}
          />
        );
      case "beneficiaries":
        return <BeneficiariesPage user={user} openCreateTrigger={createTrigger} />;
      case "comparison":
        return !isItiAdmin ? (
          <ItiComparisonPage />
        ) : (
          <DashboardPage user={user} onNavigate={handleNavigate} onQuickAdd={handleQuickAdd} />
        );
      case "reports":
        return <ReportsPage user={user} />;
      case "audit":
        return <AuditLogPage user={user} />;
      case "itis":
        return isSuperAdmin ? (
          <ItiManagementPage />
        ) : (
          <DashboardPage user={user} onNavigate={handleNavigate} onQuickAdd={handleQuickAdd} />
        );
      case "users":
        return isSuperAdmin ? (
          <UserManagementPage currentUser={user} />
        ) : (
          <DashboardPage user={user} onNavigate={handleNavigate} onQuickAdd={handleQuickAdd} />
        );
      case "profile":
        return <ProfilePage user={user} />;
      case "dashboard":
      default:
        return (
          <DashboardPage
            user={user}
            onNavigate={handleNavigate}
            onQuickAdd={handleQuickAdd}
          />
        );
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        activePage={activePage}
        pendingCount={notifications.pending_count || 0}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="main-area">
        <Topbar
          user={user}
          activePage={activePage}
          notifications={notifications}
          onOpenMenu={() => setSidebarOpen(true)}
          onOpenProfile={() => handleNavigate("profile")}
          onOpenApprovals={() => handleNavigate("approvals")}
        />
        <main className="page-content">{renderPage()}</main>
        <footer className="app-footer">
          <span>
            <strong>ITI ConnectX</strong> · Unified Beneficiary Intelligence &amp; Management Platform (KKH-37)
          </span>
          <span>
            Connected to centralised MySQL database · Fictional demonstration data
          </span>
        </footer>
      </div>
    </div>
  );
}
