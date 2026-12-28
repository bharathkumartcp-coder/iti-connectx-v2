import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Send,
  PauseCircle,
  RotateCcw,
  Eye,
  Search,
  CheckCheck,
  Inbox,
} from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import StatCard from "../components/StatCard.jsx";
import ReviewModal from "../components/ReviewModal.jsx";
import BeneficiaryViewModal from "../components/BeneficiaryViewModal.jsx";
import { formatCurrency, formatDate, getStatusBadgeClass } from "../utils/format.js";

const QUEUE_TABS = [
  { id: "Pending Verification", label: "Pending Verification" },
  { id: "Approved", label: "Ready to Disburse" },
  { id: "Inactive", label: "On Hold / Returned" },
  { id: "Disbursed", label: "Disbursed" },
];

export default function ApprovalsPage({ user, onQueueChanged }) {
  const toast = useToast();
  const isItiAdmin = user.role === "iti_admin";
  const canDisburse = !isItiAdmin;

  const [tab, setTab] = useState("Pending Verification");
  const [search, setSearch] = useState("");
  const [itiFilter, setItiFilter] = useState("all");
  const [itis, setItis] = useState([]);
  const [counts, setCounts] = useState({ pending_count: 0, approved_count: 0, hold_count: 0 });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [reviewTarget, setReviewTarget] = useState(null); // { record, action }
  const [viewingRecord, setViewingRecord] = useState(null);

  const onQueueChangedRef = useRef(onQueueChanged);
  useEffect(() => {
    onQueueChangedRef.current = onQueueChanged;
  }, [onQueueChanged]);

  useEffect(() => {
    api
      .get("/beneficiaries/meta")
      .then((res) => setItis(res.itis || []))
      .catch(() => {});
  }, []);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        status: tab,
        page_size: 50,
        sort_by: "created_at",
        sort_dir: "asc",
      };
      if (search.trim()) params.search = search.trim();
      if (!isItiAdmin && itiFilter !== "all") params.iti_id = itiFilter;

      const [listRes, notifRes] = await Promise.all([
        api.get("/beneficiaries", params),
        api.get("/audit-logs/notifications"),
      ]);
      setItems(listRes.items || []);
      setCounts({
        pending_count: notifRes.pending_count || 0,
        approved_count: notifRes.approved_count || 0,
        hold_count: notifRes.hold_count || 0,
      });
      setSelectedIds([]);
      setHasLoadedOnce(true);
      if (onQueueChangedRef.current) onQueueChangedRef.current(notifRes);
    } catch (err) {
      toast.error(err.message || "Unable to load verification queue.");
    } finally {
      setLoading(false);
    }
  }, [tab, search, itiFilter, isItiAdmin, toast]);

  useEffect(() => {
    const t = window.setTimeout(loadQueue, 200);
    return () => window.clearTimeout(t);
  }, [loadQueue]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((r) => r.id));
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await api.post("/beneficiaries/bulk-review", {
        ids: selectedIds,
        action,
      });
      toast.success(res.message);
      loadQueue();
    } catch (err) {
      toast.error(err.message || "Bulk update failed.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleResolved = (message) => {
    toast.success(message);
    setReviewTarget(null);
    loadQueue();
  };

  return (
    <div>
      <div className="page-hero">
        <div>
          <div className="hero-eyebrow">
            <Clock size={13} />
            Live Verification Workflow
          </div>
          <h2>Pending Requests &amp; Approval Queue</h2>
          <p>
            {isItiAdmin
              ? `Verify community certificates and approve pending requests submitted by ${user.iti_short_name} ITI.`
              : "Review, verify, approve, hold, or disburse SC/ST scholarship requests across all 5 ITIs with full audit tracking."}
          </p>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <StatCard
          label="Pending Verification"
          value={counts.pending_count}
          sub="Awaiting officer review"
          icon={Clock}
          accent="#d97706"
          iconBg="#fef6e6"
          iconColor="#b45309"
        />
        <StatCard
          label="Approved · Ready to Disburse"
          value={counts.approved_count}
          sub={canDisburse ? "Queued for DBT payout" : "Pending district DBT release"}
          icon={CheckCircle2}
          accent="#0284c7"
          iconBg="#e0f2fe"
          iconColor="#0369a1"
        />
        <StatCard
          label="On Hold / Returned"
          value={counts.hold_count}
          sub="Requires document follow-up"
          icon={PauseCircle}
          accent="#dc2626"
          iconBg="#fef0f0"
          iconColor="#b91c1c"
        />
      </div>

      <div className="card">
        {isItiAdmin && tab === "Approved" && (
          <div
            className="notice-banner"
            style={{
              margin: "14px 16px 0",
              background: "#e0f2fe",
              borderColor: "#7dd3fc",
              color: "#075985",
            }}
          >
            <Send size={16} style={{ flexShrink: 0 }} />
            <span>
              <strong>District Approval Required for DBT Release:</strong> As an ITI Administrator,
              your verification is complete. To disburse the scholarship, sign in as{" "}
              <strong>District Officer</strong> (<code>district_officer</code> / <code>Officer@123</code>)
              or <strong>Super Admin</strong> (<code>superadmin</code> / <code>Admin@123</code>) and
              click <strong>Disburse</strong> in this tab.
            </span>
          </div>
        )}
        <div className="queue-tabs">
          {QUEUE_TABS.map((t) => {
            const count =
              t.id === "Pending Verification"
                ? counts.pending_count
                : t.id === "Approved"
                  ? counts.approved_count
                  : t.id === "Inactive"
                    ? counts.hold_count
                    : null;
            return (
              <button
                key={t.id}
                type="button"
                className={`queue-tab ${tab === t.id ? "active" : ""}`}
                onClick={() => setTab(t.id)}
              >
                <span>{t.label}</span>
                {count !== null && (
                  <span className={`queue-count ${t.id === "Pending Verification" && count > 0 ? "alert" : ""}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="filter-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search student name, ID, course or admission number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {!isItiAdmin && (
            <select
              className="filter-select"
              value={itiFilter}
              onChange={(e) => setItiFilter(e.target.value)}
            >
              <option value="all">All ITIs</option>
              {itis.map((iti) => (
                <option key={iti.id} value={iti.id}>
                  {iti.short_name}
                </option>
              ))}
            </select>
          )}

          {selectedIds.length > 0 && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: "#0b2545" }}>
                {selectedIds.length} selected:
              </span>
              {tab === "Pending Verification" && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={bulkBusy}
                  onClick={() => handleBulkAction("approve")}
                >
                  <CheckCheck size={14} />
                  Bulk Approve
                </button>
              )}
              {tab === "Approved" && canDisburse && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={bulkBusy}
                  onClick={() => handleBulkAction("disburse")}
                >
                  <Send size={14} />
                  Bulk Disburse DBT
                </button>
              )}
              {(tab === "Inactive" || tab === "Approved") && (
                <button
                  type="button"
                  className="btn btn-light btn-sm"
                  disabled={bulkBusy}
                  onClick={() => handleBulkAction("return_pending")}
                >
                  <RotateCcw size={14} />
                  Move to Pending
                </button>
              )}
            </div>
          )}
        </div>

        <div className="table-wrap" style={{ position: "relative", minHeight: 220, opacity: loading && hasLoadedOnce ? 0.65 : 1, transition: "opacity 0.15s ease" }}>
          {loading && !hasLoadedOnce ? (
            <div className="loading-inline">
              <div className="spinner" />
              <span>Loading workflow queue...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <Inbox size={36} color="#94a3b8" />
              <h4>Queue is all caught up!</h4>
              <p>There are no beneficiary requests currently in &ldquo;{tab}&rdquo;.</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>
                    <input
                      type="checkbox"
                      checked={items.length > 0 && selectedIds.length === items.length}
                      onChange={toggleSelectAll}
                      aria-label="Select all requests"
                    />
                  </th>
                  <th>Student ID</th>
                  <th>Beneficiary</th>
                  {!isItiAdmin && <th>ITI</th>}
                  <th>Category / Course</th>
                  <th>Scholarship</th>
                  <th>Current Status / Remarks</th>
                  <th>Last Reviewed</th>
                  <th>Resolve Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleSelect(row.id)}
                        aria-label={`Select ${row.name}`}
                      />
                    </td>
                    <td>
                      <span className="code-tag">{row.student_id}</span>
                    </td>
                    <td className="student-name-cell">
                      <strong>{row.name}</strong>
                      <span>
                        {row.admission_number} · {row.academic_year}
                      </span>
                    </td>
                    {!isItiAdmin && <td>{row.iti_short_name}</td>}
                    <td className="student-name-cell">
                      <div>
                        <span className={row.category === "SC" ? "badge badge-sc" : "badge badge-st"}>
                          {row.category}
                        </span>
                      </div>
                      <span>{row.course}</span>
                    </td>
                    <td style={{ fontWeight: 700, color: "#0b2545" }}>
                      {formatCurrency(row.scholarship_amount)}
                      {row.dbt_reference && (
                        <div style={{ fontSize: 10.5, color: "#0f766e", fontFamily: "monospace" }}>
                          {row.dbt_reference}
                        </div>
                      )}
                    </td>
                    <td style={{ maxWidth: 230 }}>
                      <span className={getStatusBadgeClass(row.beneficiary_status)}>
                        {row.beneficiary_status}
                      </span>
                      <div style={{ fontSize: 11.5, color: "#6c7f99", marginTop: 4, lineHeight: 1.35 }}>
                        {row.remarks || "No remarks yet."}
                      </div>
                    </td>
                    <td className="student-name-cell">
                      <span style={{ color: "#334155", fontWeight: 500 }}>
                        {row.reviewed_by_name || "Not reviewed"}
                      </span>
                      <span>{row.reviewed_at ? formatDate(row.reviewed_at) : "—"}</span>
                    </td>
                    <td>
                      <div className="actions-cell" style={{ flexWrap: "nowrap" }}>
                        {row.beneficiary_status === "Pending Verification" && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => setReviewTarget({ record: row, action: "approve" })}
                            >
                              <CheckCircle2 size={13} />
                              Approve
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="Place on Hold / Return"
                              onClick={() => setReviewTarget({ record: row, action: "hold" })}
                            >
                              <PauseCircle size={15} />
                            </button>
                          </>
                        )}
                        {row.beneficiary_status === "Approved" && (
                          <>
                            {canDisburse ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setReviewTarget({ record: row, action: "disburse" })}
                              >
                                <Send size={13} />
                                Disburse
                              </button>
                            ) : (
                              <span
                                className="badge badge-approved"
                                title="Switch to District Officer or Super Admin to disburse DBT"
                              >
                                Awaiting DBT Release
                              </span>
                            )}
                            <button
                              type="button"
                              className="icon-btn"
                              title="Return to Pending"
                              onClick={() => setReviewTarget({ record: row, action: "return_pending" })}
                            >
                              <RotateCcw size={14} />
                            </button>
                          </>
                        )}
                        {row.beneficiary_status === "Inactive" && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setReviewTarget({ record: row, action: "return_pending" })}
                          >
                            <RotateCcw size={13} />
                            Re-open
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-btn"
                          title="Inspect Student Profile"
                          onClick={() => setViewingRecord(row)}
                        >
                          <Eye size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <ReviewModal
        record={reviewTarget?.record}
        action={reviewTarget?.action}
        onClose={() => setReviewTarget(null)}
        onResolved={handleResolved}
      />

      <BeneficiaryViewModal
        record={viewingRecord}
        canEdit={false}
        onEdit={() => {}}
        onClose={() => setViewingRecord(null)}
      />
    </div>
  );
}
