import React from "react";
import { Printer, X, Edit3 } from "lucide-react";
import { formatCurrency, formatDate, getStatusBadgeClass } from "../utils/format.js";

export default function BeneficiaryViewModal({ record, canEdit, onEdit, onClose }) {
  if (!record) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>{record.name}</h3>
            <p>
              <span className="code-tag">{record.student_id}</span>
              {" · "}
              {record.iti_name}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="cert-header">
            <h2 style={{ fontSize: 18 }}>ITI ConnectX — Unified Beneficiary Intelligence Portal</h2>
            <p style={{ fontSize: 12, color: "#4a5c78", marginTop: 2 }}>
              Official SC/ST Student Beneficiary Verification Slip · Kanyakumari District (KKH-37)
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            <span className={record.category === "SC" ? "badge badge-sc" : "badge badge-st"}>
              {record.category} Category
            </span>
            <span className={getStatusBadgeClass(record.beneficiary_status)}>
              {record.beneficiary_status}
            </span>
            <span className="badge badge-active">{record.academic_year}</span>
          </div>

          <div className="detail-grid">
            <div className="detail-item">
              <span>Admission Number</span>
              <strong>{record.admission_number}</strong>
            </div>
            <div className="detail-item">
              <span>Course / Trade</span>
              <strong>{record.course}</strong>
            </div>
            <div className="detail-item">
              <span>Gender</span>
              <strong>{record.gender}</strong>
            </div>
            <div className="detail-item">
              <span>Date of Birth</span>
              <strong>{formatDate(record.date_of_birth)}</strong>
            </div>
            <div className="detail-item">
              <span>Phone Number</span>
              <strong>{record.phone || "—"}</strong>
            </div>
            <div className="detail-item">
              <span>Email Address</span>
              <strong>{record.email || "—"}</strong>
            </div>
            <div className="detail-item">
              <span>Parent / Guardian</span>
              <strong>{record.guardian_name || "—"}</strong>
            </div>
            <div className="detail-item">
              <span>Scholarship Amount</span>
              <strong>{formatCurrency(record.scholarship_amount)}</strong>
            </div>
            <div className="detail-item full">
              <span>Beneficiary Scheme</span>
              <strong>{record.scheme_name || "Post-Matric SC/ST Scholarship & Stipend"}</strong>
            </div>
            <div className="detail-item full">
              <span>Remarks & Verification Notes</span>
              <strong style={{ fontWeight: 500 }}>
                {record.remarks || "No verification remarks recorded yet."}
              </strong>
            </div>
            <div className="detail-item">
              <span>Recorded By</span>
              <strong>{record.created_by_name || "System"}</strong>
            </div>
            <div className="detail-item">
              <span>DBT Reference</span>
              <strong style={{ fontFamily: "ui-monospace, monospace" }}>
                {record.dbt_reference || "Not disbursed yet"}
              </strong>
            </div>
            <div className="detail-item">
              <span>Verified / Reviewed By</span>
              <strong>{record.reviewed_by_name || "Awaiting review"}</strong>
            </div>
            <div className="detail-item">
              <span>Last Updated</span>
              <strong>{formatDate(record.reviewed_at || record.updated_at || record.created_at)}</strong>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-light" onClick={() => window.print()}>
            <Printer size={15} />
            Print Profile
          </button>
          {canEdit && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                onClose();
                onEdit(record);
              }}
            >
              <Edit3 size={15} />
              Edit Record
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
