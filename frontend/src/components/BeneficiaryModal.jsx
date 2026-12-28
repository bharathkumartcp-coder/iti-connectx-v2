import React, { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { api } from "../api/client.js";

const EMPTY_FORM = {
  student_id: "",
  name: "",
  iti_id: "",
  admission_number: "",
  gender: "Male",
  category: "SC",
  course: "Electrician",
  academic_year: "2025-26",
  beneficiary_status: "Pending Verification",
  date_of_birth: "",
  phone: "",
  email: "",
  guardian_name: "",
  scheme_name: "Post-Matric SC/ST Scholarship & Stipend",
  scholarship_amount: "12500",
  remarks: "",
};

export default function BeneficiaryModal({
  open,
  mode = "create",
  initialData = null,
  meta,
  user,
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);

  const isItiAdmin = user.role === "iti_admin";

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (mode === "edit" && initialData) {
      setForm({
        student_id: initialData.student_id || "",
        name: initialData.name || "",
        iti_id: String(initialData.iti_id || ""),
        admission_number: initialData.admission_number || "",
        gender: initialData.gender || "Male",
        category: initialData.category || "SC",
        course: initialData.course || "Electrician",
        academic_year: initialData.academic_year || "2025-26",
        beneficiary_status: initialData.beneficiary_status || "Pending Verification",
        date_of_birth: initialData.date_of_birth
          ? initialData.date_of_birth.slice(0, 10)
          : "",
        phone: initialData.phone || "",
        email: initialData.email || "",
        guardian_name: initialData.guardian_name || "",
        scheme_name: initialData.scheme_name || "Post-Matric SC/ST Scholarship & Stipend",
        scholarship_amount:
          initialData.scholarship_amount !== undefined
            ? String(initialData.scholarship_amount)
            : "12500",
        remarks: initialData.remarks || "",
      });
    } else {
      const defaultIti = isItiAdmin
        ? String(user.iti_id)
        : meta?.itis?.[0]?.id
          ? String(meta.itis[0].id)
          : "";
      setForm({
        ...EMPTY_FORM,
        iti_id: defaultIti,
        course: meta?.courses?.[0] || "Electrician",
        academic_year: meta?.academic_years?.[0] || "2026-27",
      });
    }
  }, [open, mode, initialData, meta, user, isItiAdmin]);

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

  const handleSuggestId = async () => {
    if (!form.iti_id) return;
    setSuggesting(true);
    try {
      const data = await api.get("/beneficiaries/next-id", { iti_id: form.iti_id });
      handleChange("student_id", data.student_id);
    } catch {
      // silent fallback
    } finally {
      setSuggesting(false);
    }
  };

  const validateClient = () => {
    const next = {};
    if (!form.student_id.trim()) next.student_id = "Student ID is required.";
    if (!form.name.trim()) next.name = "Student name is required.";
    if (!form.iti_id) next.iti_id = "Please select an ITI.";
    if (!form.admission_number.trim()) next.admission_number = "Admission number is required.";
    if (!form.academic_year.trim()) next.academic_year = "Academic year is required.";
    if (!form.course.trim()) next.course = "Course is required.";
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      const payload = {
        ...form,
        iti_id: Number(form.iti_id),
        scholarship_amount: form.scholarship_amount === "" ? 0 : Number(form.scholarship_amount),
      };

      let result;
      if (mode === "edit" && initialData) {
        result = await api.put(`/beneficiaries/${initialData.id}`, payload);
      } else {
        result = await api.post("/beneficiaries", payload);
      }
      onSaved(result.message, result.beneficiary);
    } catch (err) {
      if (err.details) {
        setErrors(err.details);
      }
      setErrors((prev) => ({ ...prev, _general: err.message }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>{mode === "edit" ? "Edit Beneficiary Record" : "Register New Beneficiary"}</h3>
            <p>
              {mode === "edit"
                ? `Updating ${initialData?.student_id}`
                : "Capture verified SC/ST student beneficiary details directly into MySQL"}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "contents" }}>
          <div className="modal-body">
            {errors._general && <div className="login-error">{errors._general}</div>}

            <div className="form-grid">
              <div className="form-group">
                <label>
                  Student ID <span className="req">*</span>
                </label>
                <div className="input-with-action">
                  <input
                    type="text"
                    className={`form-control ${errors.student_id ? "has-error" : ""}`}
                    placeholder="e.g., ICX-NGL-2026-016"
                    value={form.student_id}
                    onChange={(e) => handleChange("student_id", e.target.value)}
                  />
                  {mode === "create" && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleSuggestId}
                      disabled={suggesting || !form.iti_id}
                      title="Auto-generate next Student ID"
                    >
                      <Sparkles size={14} />
                      Auto
                    </button>
                  )}
                </div>
                {errors.student_id && <span className="field-error">{errors.student_id}</span>}
              </div>

              <div className="form-group">
                <label>
                  Admission Number <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.admission_number ? "has-error" : ""}`}
                  placeholder="e.g., ADM-NGL-26-205"
                  value={form.admission_number}
                  onChange={(e) => handleChange("admission_number", e.target.value)}
                />
                {errors.admission_number && (
                  <span className="field-error">{errors.admission_number}</span>
                )}
              </div>

              <div className="form-group">
                <label>
                  Student Full Name <span className="req">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.name ? "has-error" : ""}`}
                  placeholder="Enter full student name"
                  value={form.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                />
                {errors.name && <span className="field-error">{errors.name}</span>}
              </div>

              <div className="form-group">
                <label>
                  Industrial Training Institute (ITI) <span className="req">*</span>
                </label>
                <select
                  className={`form-control ${errors.iti_id ? "has-error" : ""}`}
                  value={form.iti_id}
                  onChange={(e) => handleChange("iti_id", e.target.value)}
                  disabled={isItiAdmin}
                >
                  <option value="">Select ITI...</option>
                  {(meta?.itis || []).map((iti) => (
                    <option key={iti.id} value={iti.id}>
                      {iti.short_name} ({iti.code})
                    </option>
                  ))}
                </select>
                {errors.iti_id && <span className="field-error">{errors.iti_id}</span>}
              </div>

              <div className="form-group">
                <label>
                  Gender <span className="req">*</span>
                </label>
                <select
                  className="form-control"
                  value={form.gender}
                  onChange={(e) => handleChange("gender", e.target.value)}
                >
                  {(meta?.genders || ["Male", "Female", "Other"]).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>
                  Category (SC/ST) <span className="req">*</span>
                </label>
                <select
                  className="form-control"
                  value={form.category}
                  onChange={(e) => handleChange("category", e.target.value)}
                >
                  <option value="SC">SC (Scheduled Caste)</option>
                  <option value="ST">ST (Scheduled Tribe)</option>
                </select>
              </div>

              <div className="form-group">
                <label>
                  Course / Trade <span className="req">*</span>
                </label>
                <select
                  className={`form-control ${errors.course ? "has-error" : ""}`}
                  value={form.course}
                  onChange={(e) => handleChange("course", e.target.value)}
                >
                  {(meta?.courses || []).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {errors.course && <span className="field-error">{errors.course}</span>}
              </div>

              <div className="form-group">
                <label>
                  Academic Year <span className="req">*</span>
                </label>
                <select
                  className={`form-control ${errors.academic_year ? "has-error" : ""}`}
                  value={form.academic_year}
                  onChange={(e) => handleChange("academic_year", e.target.value)}
                >
                  {(meta?.academic_years || ["2026-27", "2025-26", "2024-25"]).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                {errors.academic_year && (
                  <span className="field-error">{errors.academic_year}</span>
                )}
              </div>

              <div className="form-group">
                <label>
                  Beneficiary Status <span className="req">*</span>
                </label>
                <select
                  className="form-control"
                  value={form.beneficiary_status}
                  onChange={(e) => handleChange("beneficiary_status", e.target.value)}
                >
                  {(
                    meta?.statuses || [
                      "Pending Verification",
                      "Active",
                      "Approved",
                      "Disbursed",
                      "Completed",
                      "Inactive",
                    ]
                  ).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Date of Birth</label>
                <input
                  type="date"
                  className={`form-control ${errors.date_of_birth ? "has-error" : ""}`}
                  value={form.date_of_birth}
                  onChange={(e) => handleChange("date_of_birth", e.target.value)}
                />
                {errors.date_of_birth && (
                  <span className="field-error">{errors.date_of_birth}</span>
                )}
              </div>

              <div className="form-group">
                <label>Phone Number</label>
                <input
                  type="text"
                  className={`form-control ${errors.phone ? "has-error" : ""}`}
                  placeholder="e.g., 9876543210"
                  value={form.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                />
                {errors.phone && <span className="field-error">{errors.phone}</span>}
              </div>

              <div className="form-group">
                <label>Student Email</label>
                <input
                  type="email"
                  className={`form-control ${errors.email ? "has-error" : ""}`}
                  placeholder="student@example.in"
                  value={form.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                />
                {errors.email && <span className="field-error">{errors.email}</span>}
              </div>

              <div className="form-group">
                <label>Parent / Guardian Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Guardian full name"
                  value={form.guardian_name}
                  onChange={(e) => handleChange("guardian_name", e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Scholarship Amount (INR)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  className={`form-control ${errors.scholarship_amount ? "has-error" : ""}`}
                  value={form.scholarship_amount}
                  onChange={(e) => handleChange("scholarship_amount", e.target.value)}
                />
                {errors.scholarship_amount && (
                  <span className="field-error">{errors.scholarship_amount}</span>
                )}
              </div>

              <div className="form-group full">
                <label>Beneficiary Scheme Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.scheme_name}
                  onChange={(e) => handleChange("scheme_name", e.target.value)}
                />
              </div>

              <div className="form-group full">
                <label>Verification Remarks / Notes</label>
                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Add verification notes or disbursement remarks..."
                  value={form.remarks}
                  onChange={(e) => handleChange("remarks", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? "Saving..."
                : mode === "edit"
                  ? "Save Changes"
                  : "Register Beneficiary"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
