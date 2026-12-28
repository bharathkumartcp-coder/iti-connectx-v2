import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "../api/client.js";

const EMPTY_ITI = {
  code: "",
  name: "",
  short_name: "",
  district: "Kanyakumari",
  address: "",
  contact_email: "",
  contact_phone: "",
  principal_name: "",
  capacity: "150",
  is_active: true,
};

export default function ItiModal({ open, mode = "create", initialData = null, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY_ITI);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (mode === "edit" && initialData) {
      setForm({
        code: initialData.code || "",
        name: initialData.name || "",
        short_name: initialData.short_name || "",
        district: initialData.district || "Kanyakumari",
        address: initialData.address || "",
        contact_email: initialData.contact_email || "",
        contact_phone: initialData.contact_phone || "",
        principal_name: initialData.principal_name || "",
        capacity: String(initialData.capacity || 150),
        is_active: Boolean(initialData.is_active),
      });
    } else {
      setForm(EMPTY_ITI);
    }
  }, [open, mode, initialData]);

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
        ...form,
        capacity: Number(form.capacity),
      };
      const result =
        mode === "edit" && initialData
          ? await api.put(`/itis/${initialData.id}`, payload)
          : await api.post("/itis", payload);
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
            <h3>{mode === "edit" ? "Edit ITI Details" : "Add New ITI"}</h3>
            <p>Configure institute metadata, capacity and official contact details</p>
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
                  ITI Code <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.code ? "has-error" : ""}`}
                  placeholder="e.g., ITI-PDR"
                  value={form.code}
                  onChange={(e) => handleChange("code", e.target.value.toUpperCase())}
                />
                {errors.code && <span className="field-error">{errors.code}</span>}
              </div>

              <div className="form-group">
                <label>
                  Location / Short Name <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.short_name ? "has-error" : ""}`}
                  placeholder="e.g., Padmanabhapuram"
                  value={form.short_name}
                  onChange={(e) => handleChange("short_name", e.target.value)}
                />
                {errors.short_name && <span className="field-error">{errors.short_name}</span>}
              </div>

              <div className="form-group full">
                <label>
                  Official ITI Full Name <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.name ? "has-error" : ""}`}
                  placeholder="Government Industrial Training Institute, ..."
                  value={form.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                />
                {errors.name && <span className="field-error">{errors.name}</span>}
              </div>

              <div className="form-group">
                <label>District</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.district}
                  onChange={(e) => handleChange("district", e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Student Capacity</label>
                <input
                  type="number"
                  min="1"
                  className={`form-control ${errors.capacity ? "has-error" : ""}`}
                  value={form.capacity}
                  onChange={(e) => handleChange("capacity", e.target.value)}
                />
                {errors.capacity && <span className="field-error">{errors.capacity}</span>}
              </div>

              <div className="form-group">
                <label>Principal Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.principal_name}
                  onChange={(e) => handleChange("principal_name", e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Contact Phone</label>
                <input
                  type="text"
                  className={`form-control ${errors.contact_phone ? "has-error" : ""}`}
                  value={form.contact_phone}
                  onChange={(e) => handleChange("contact_phone", e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Official Email</label>
                <input
                  type="email"
                  className={`form-control ${errors.contact_email ? "has-error" : ""}`}
                  value={form.contact_email}
                  onChange={(e) => handleChange("contact_email", e.target.value)}
                />
                {errors.contact_email && <span className="field-error">{errors.contact_email}</span>}
              </div>

              <div className="form-group">
                <label>Account Status</label>
                <select
                  className="form-control"
                  value={form.is_active ? "1" : "0"}
                  onChange={(e) => handleChange("is_active", e.target.value === "1")}
                >
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </div>

              <div className="form-group full">
                <label>Campus Address</label>
                <textarea
                  rows={2}
                  className="form-control"
                  value={form.address}
                  onChange={(e) => handleChange("address", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : mode === "edit" ? "Update ITI" : "Create ITI"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
