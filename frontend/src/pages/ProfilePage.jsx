import React, { useState } from "react";
import { ShieldCheck, KeyRound } from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import { formatDate, getInitials } from "../utils/format.js";

export default function ProfilePage({ user }) {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setSaving(true);
    try {
      const res = await api.post("/auth/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      toast.success(res.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.message || "Unable to update password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="charts-grid">
      <div className="card col-span-6">
        <div className="card-header">
          <div>
            <h3>Account Profile</h3>
            <p>Verified identity &amp; role-based access scope</p>
          </div>
          <span className={`badge badge-role-${user.role}`}>{user.role_label}</span>
        </div>
        <div className="card-body">
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20 }}>
            <div className="avatar" style={{ width: 54, height: 54, fontSize: 18 }}>
              {getInitials(user.full_name)}
            </div>
            <div>
              <h3 style={{ fontSize: 18 }}>{user.full_name}</h3>
              <p style={{ color: "#6c7f99", fontSize: 13 }}>
                {user.designation || user.role_label}
              </p>
            </div>
          </div>

          <div className="detail-grid">
            <div className="detail-item">
              <span>Username</span>
              <strong>{user.username}</strong>
            </div>
            <div className="detail-item">
              <span>Email Address</span>
              <strong>{user.email}</strong>
            </div>
            <div className="detail-item">
              <span>Assigned Scope</span>
              <strong>
                {user.role === "iti_admin"
                  ? user.iti_name || "Assigned ITI"
                  : "All ITIs (District / State)"}
              </strong>
            </div>
            <div className="detail-item">
              <span>Last Login</span>
              <strong>{user.last_login ? formatDate(user.last_login) : "Current Session"}</strong>
            </div>
            <div className="detail-item full">
              <span>Security Enforcement</span>
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#0f766e" }}>
                <ShieldCheck size={16} />
                JWT-authenticated session with server-side RBAC and parameterized SQL queries
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="card col-span-6">
        <div className="card-header">
          <div>
            <h3>Change Password</h3>
            <p>Keep your official ITI ConnectX credentials secure</p>
          </div>
          <KeyRound size={18} color="#1d70b8" />
        </div>
        <div className="card-body">
          {error && <div className="login-error">{error}</div>}
          <form onSubmit={handlePasswordChange} style={{ display: "grid", gap: 14 }}>
            <div className="form-group">
              <label>Current Password</label>
              <input
                type="password"
                className="form-control"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>New Password</label>
              <input
                type="password"
                className="form-control"
                required
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Confirm New Password</label>
              <input
                type="password"
                className="form-control"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving}
              style={{ justifySelf: "start" }}
            >
              {saving ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
