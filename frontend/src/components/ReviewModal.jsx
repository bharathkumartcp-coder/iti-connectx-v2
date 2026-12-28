import React, { useEffect, useState } from "react";
import { CheckCircle2, Send, PauseCircle, RotateCcw, X } from "lucide-react";
import { api } from "../api/client.js";
import { formatCurrency } from "../utils/format.js";

const ACTION_CONFIG = {
  approve: {
    title: "Verify & Approve Request",
    btn: "Approve Request",
    btnClass: "btn btn-primary",
    icon: CheckCircle2,
    placeholder: "e.g., Community certificate and attendance verified.",
    requireRemarks: false,
  },
  disburse: {
    title: "Disburse Scholarship (DBT)",
    btn: "Confirm DBT Disbursement",
    btnClass: "btn btn-primary",
    icon: Send,
    placeholder: "Optional note regarding DBT batch transfer.",
    requireRemarks: false,
  },
  hold: {
    title: "Place Request on Hold / Return",
    btn: "Place on Hold",
    btnClass: "btn btn-danger",
    icon: PauseCircle,
    placeholder: "Required: explain missing document or reason for hold...",
    requireRemarks: true,
  },
  return_pending: {
    title: "Return to Pending Verification",
    btn: "Move to Pending",
    btnClass: "btn btn-outline",
    icon: RotateCcw,
    placeholder: "Optional note on what requires re-verification.",
    requireRemarks: false,
  },
};

export default function ReviewModal({ record, action, onClose, onResolved }) {
  const [remarks, setRemarks] = useState("");
  const [dbtRef, setDbtRef] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const cfg = ACTION_CONFIG[action] || ACTION_CONFIG.approve;
  const Icon = cfg.icon;

  useEffect(() => {
    if (!record || !action) return;
    setRemarks("");
    setError("");
    if (action === "disburse") {
      const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      setDbtRef(record.dbt_reference || `DBT-${today}-${String(record.id).padStart(4, "0")}`);
    } else {
      setDbtRef("");
    }
  }, [record, action]);

  if (!record || !action) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (cfg.requireRemarks && remarks.trim().length < 4) {
      setError("Please enter a brief reason (at least 4 characters) to place this request on hold.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post(`/beneficiaries/${record.id}/review`, {
        action,
        remarks: remarks.trim(),
        dbt_reference: dbtRef.trim(),
      });
      onResolved(res.message, res.beneficiary);
    } catch (err) {
      setError(err.message || "Unable to update request status.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-sm" style={{ maxWidth: 490 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="stat-icon" style={{ width: 36, height: 36, borderRadius: 10 }}>
              <Icon size={18} />
            </div>
            <div>
              <h3>{cfg.title}</h3>
              <p>{record.student_id}</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "contents" }}>
          <div className="modal-body" style={{ display: "grid", gap: 14 }}>
            <div className="detail-item" style={{ background: "#f2f8fe", borderColor: "#b9dbf8" }}>
              <span>Beneficiary Summary</span>
              <strong style={{ display: "block", fontSize: 14.5 }}>{record.name}</strong>
              <div style={{ fontSize: 12, color: "#4a5c78", marginTop: 3 }}>
                {record.iti_short_name} · {record.category} · {record.course} ·{" "}
                <strong>{formatCurrency(record.scholarship_amount)}</strong>
              </div>
            </div>

            {error && <div className="login-error" style={{ marginBottom: 0 }}>{error}</div>}

            {action === "disburse" && (
              <div className="form-group">
                <label>DBT Transaction Reference Number</label>
                <input
                  type="text"
                  className="form-control"
                  value={dbtRef}
                  onChange={(e) => setDbtRef(e.target.value.toUpperCase())}
                  placeholder="e.g., DBT-20261228-0001"
                />
              </div>
            )}

            <div className="form-group">
              <label>
                Official Remarks {cfg.requireRemarks && <span className="req">*</span>}
              </label>
              <textarea
                rows={3}
                className="form-control"
                placeholder={cfg.placeholder}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-light" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={cfg.btnClass} disabled={submitting}>
              {submitting ? "Processing..." : cfg.btn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
