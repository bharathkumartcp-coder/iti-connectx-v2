import React, { useCallback, useEffect, useState } from "react";
import { History, Search, RefreshCw } from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";

function formatTimestamp(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getActionBadge(action) {
  if (action.includes("APPROVE")) return "badge badge-approved";
  if (action.includes("DISBURSE") || action.includes("COMPLETE")) return "badge badge-disbursed";
  if (action.includes("HOLD") || action.includes("DELETE")) return "badge badge-inactive";
  if (action.includes("RETURN")) return "badge badge-pending";
  return "badge badge-active";
}

export default function AuditLogPage({ user }) {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 100 };
      if (search.trim()) params.search = search.trim();
      if (actionFilter !== "all") params.action = actionFilter;
      const res = await api.get("/audit-logs", params);
      setLogs(res.logs || []);
    } catch (err) {
      toast.error(err.message || "Failed to load activity log.");
    } finally {
      setLoading(false);
    }
  }, [search, actionFilter, toast]);

  useEffect(() => {
    const t = window.setTimeout(loadLogs, 200);
    return () => window.clearTimeout(t);
  }, [loadLogs]);

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <h3>Activity &amp; Audit Trail</h3>
            <p>
              {user.role === "iti_admin"
                ? `Timestamped verification and account events for ${user.iti_short_name} ITI`
                : "Immutable district-wide log of approvals, disbursements, registrations, and logins"}
            </p>
          </div>
          <button type="button" className="btn btn-light btn-sm" onClick={loadLogs}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>

        <div className="filter-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search officer name, student ID, or summary..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="filter-select"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            <option value="all">All Actions</option>
            <option value="APPROVE_BENEFICIARY">Approvals</option>
            <option value="DISBURSE_BENEFICIARY">DBT Disbursements</option>
            <option value="HOLD_BENEFICIARY">Holds / Returns</option>
            <option value="CREATE_BENEFICIARY">Registrations</option>
            <option value="BULK_APPROVE_BENEFICIARY">Bulk Approvals</option>
            <option value="BULK_DISBURSE_BENEFICIARY">Bulk Disbursements</option>
            <option value="USER_LOGIN">User Sign-Ins</option>
            <option value="USER_REGISTER">Account Sign-Ups</option>
          </select>
        </div>

        <div className="table-wrap">
          {loading ? (
            <div className="loading-inline">
              <div className="spinner" />
              <span>Loading audit records...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="empty-state">
              <History size={34} color="#94a3b8" />
              <h4>No activity records yet</h4>
              <p>Actions such as approvals, disbursements, and sign-ins will appear here automatically.</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Performed By</th>
                  <th>Action</th>
                  <th>ITI Scope</th>
                  <th>Summary Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: "nowrap", fontSize: 12, color: "#4a5c78" }}>
                      {formatTimestamp(log.created_at)}
                    </td>
                    <td className="student-name-cell">
                      <strong>{log.actor_name}</strong>
                      <span>{log.actor_role_label}</span>
                    </td>
                    <td>
                      <span className={getActionBadge(log.action)}>
                        {log.action.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td>{log.iti_short_name || "District / All"}</td>
                    <td style={{ maxWidth: 420 }}>{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
