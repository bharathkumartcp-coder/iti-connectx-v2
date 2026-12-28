import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "../api/client.js";

const EMPTY_USER = {
  full_name: "",
  username: "",
  email: "",
  password: "",
  role: "iti_admin",
  iti_id: "",
  designation: "",
  is_active: true,
};

export default function UserModal({
  open,
  mode = "create",
  initialData = null,
  itis = [],
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState(EMPTY_USER);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (mode === "edit" && initialData) {
      setForm({
        full_name: initialData.full_name || "",
        username: initialData.username || "",
        email: initialData.email || "",
        password: "",
        role: initialData.role || "iti_admin",
        iti_id: initialData.iti_id ? String(initialData.iti_id) : "",
        designation: initialData.designation || "",
        is_active: Boolean(initialData.is_active),
      });
    } else {
      setForm({
        ...EMPTY_USER,
        iti_id: itis[0]?.id ? String(itis[0].id) : "",
      });
    }
  }, [open, mode, initialData, itis]);

  if (!open) return null;

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const payload = {
        full_name: form.full_name,
        username: form.username,
        email: form.email,
        role: form.role,
        iti_id: form.role === "iti_admin" ? Number(form.iti_id) : null,
        designation: form.designation,
        is_active: form.is_active,
      };
      if (mode === "create" || form.password.trim()) {
        payload.password = form.password;
      }

      const result =
        mode === "edit" && initialData
          ? await api.put(`/users/${initialData.id}`, payload)
          : await api.post("/users", payload);
      onSaved(result.message);
    } catch (err) {
      setErrors({ ...(err.details || {}), _general: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>{mode === "edit" ? "Edit User Account" : "Create User Account"}</h3>
            <p>Assign role permissions and ITI data-isolation boundaries</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "contents" }}>
          <div className="modal-body">
            {errors._general && <div className="login-error">{errors._general}</div>}

            <div className="form-grid">
              <div className="form-group">
                <label>
                  Full Name <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.full_name ? "has-error" : ""}`}
                  placeholder="Officer / Admin full name"
                  value={form.full_name}
                  onChange={(e) => handleChange("full_name", e.target.value)}
                />
                {errors.full_name && <span className="field-error">{errors.full_name}</span>}
              </div>

              <div className="form-group">
                <label>
                  Username <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.username ? "has-error" : ""}`}
                  placeholder="e.g., iti_nagercoil2"
                  value={form.username}
                  onChange={(e) => handleChange("username", e.target.value)}
                />
                {errors.username && <span className="field-error">{errors.username}</span>}
              </div>

              <div className="form-group">
                <label>
                  Official Email <span className="req">*</span>
                </label>
                <input
                  type="email"
                  className={`form-control ${errors.email ? "has-error" : ""}`}
                  placeholder="user@iticonnectx.gov.in"
                  value={form.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                />
                {errors.email && <span className="field-error">{errors.email}</span>}
              </div>

              <div className="form-group">
                <label>
                  Password {mode === "create" ? <span className="req">*</span> : "(leave blank to keep)"}
                </label>
                <input
                  type="password"
                  className={`form-control ${errors.password ? "has-error" : ""}`}
                  placeholder={mode === "edit" ? "Enter new password to reset" : "Minimum 6 characters"}
                  value={form.password}
                  onChange={(e) => handleChange("password", e.target.value)}
                />
                {errors.password && <span className="field-error">{errors.password}</span>}
              </div>

              <div className="form-group">
                <label>
                  Role <span className="req">*</span>
                </label>
                <select
                  className="form-control"
                  value={form.role}
                  onChange={(e) => handleChange("role", e.target.value)}
                >
                  <option value="iti_admin">ITI Administrator</option>
                  <option value="district_officer">District Skill Training Officer</option>
                  <option value="super_admin">Super Administrator</option>
                </select>
              </div>

              {form.role === "iti_admin" ? (
                <div className="form-group">
                  <label>
                    Assigned ITI <span className="req">*</span>
                  </label>
                  <select
                    className={`form-control ${errors.iti_id ? "has-error" : ""}`}
                    value={form.iti_id}
                    onChange={(e) => handleChange("iti_id", e.target.value)}
                  >
                    <option value="">Select ITI...</option>
                    {itis.map((iti) => (
                      <option key={iti.id} value={iti.id}>
                        {iti.short_name} ({iti.code})
                      </option>
                    ))}
                  </select>
                  {errors.iti_id && <span className="field-error">{errors.iti_id}</span>}
                </div>
              ) : (
                <div className="form-group">
                  <label>Data Scope</label>
                  <input
                    type="text"
                    className="form-control"
                    disabled
                    value="All ITIs (District / State Level)"
                  />
                </div>
              )}

              <div className="form-group">
                <label>Designation</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., Training Officer"
                  value={form.designation}
                  onChange={(e) => handleChange("designation", e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Account Status</label>
                <select
                  className="form-control"
                  value={form.is_active ? "1" : "0"}
                  onChange={(e) => handleChange("is_active", e.target.value === "1")}
                >
                  <option value="1">Active</option>
                  <option value="0">Deactivated</option>
                </select>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : mode === "edit" ? "Update Account" : "Create Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
