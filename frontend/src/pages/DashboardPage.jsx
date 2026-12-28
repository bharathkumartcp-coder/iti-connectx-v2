import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  CheckCircle2,
  Clock,
  IndianRupee,
  Building2,
  ShieldCheck,
  UserPlus,
  Download,
  ArrowUpRight,
  GraduationCap,
} from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import StatCard from "../components/StatCard.jsx";
import {
  ItiStackedBarChart,
  CategoryDoughnutChart,
  StatusDoughnutChart,
  CourseBarChart,
  YearTrendChart,
  GenderBarChart,
} from "../components/Charts.jsx";
import { formatCurrency, getStatusBadgeClass } from "../utils/format.js";

export default function DashboardPage({ user, onNavigate, onQuickAdd }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState({ itis: [], academic_years: [] });
  const [selectedYear, setSelectedYear] = useState("all");
  const [selectedIti, setSelectedIti] = useState("all");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const isItiAdmin = user.role === "iti_admin";
  const isSuperAdmin = user.role === "super_admin";
  const isDistrictOfficer = user.role === "district_officer";

  useEffect(() => {
    api
      .get("/beneficiaries/meta")
      .then((res) => setMeta(res))
      .catch(() => {});
  }, []);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        academic_year: selectedYear,
        ...(!isItiAdmin ? { iti_id: selectedIti } : {}),
      };
      const res = await api.get("/dashboard/summary", params);
      setData(res);
    } catch (err) {
      toast.error(err.message || "Failed to load dashboard statistics.");
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedIti, isItiAdmin, toast]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleQuickExport = async () => {
    setExporting(true);
    try {
      const params = {
        academic_year: selectedYear,
        ...(!isItiAdmin ? { iti_id: selectedIti } : {}),
      };
      const filename = await api.downloadCsv("/reports/beneficiaries.csv", params);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err.message || "Failed to export CSV report.");
    } finally {
      setExporting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="loading-inline">
        <div className="spinner" />
        <span>Computing live statistics from MySQL...</span>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const recent = data?.recent_beneficiaries || [];
  const total = kpis.total_beneficiaries || 0;
  const scPct = total ? Math.round((kpis.sc_count / total) * 100) : 0;
  const stPct = total ? Math.round((kpis.st_count / total) * 100) : 0;

  return (
    <div>
      {/* Role-specific Hero Banner */}
      <div className="page-hero">
        <div>
          <div className="hero-eyebrow">
            <ShieldCheck size={13} />
            {user.role_label}
          </div>
          <h2>
            {isItiAdmin
              ? `${user.iti_short_name} ITI Overview`
              : isDistrictOfficer
                ? "District Consolidated Intelligence"
                : "System-Wide Command Center"}
          </h2>
          <p>
            {isItiAdmin
              ? `Real-time SC/ST beneficiary tracking strictly isolated for ${user.iti_name}.`
              : isDistrictOfficer
                ? "Monitor, compare, and export SC/ST beneficiary metrics across all participating ITIs without manual follow-ups."
                : "Full administrative oversight across ITIs, user access accounts, and centralised beneficiary records."}
          </p>
        </div>

        <div className="hero-actions">
          {!isItiAdmin && (
            <select
              className="hero-select"
              value={selectedIti}
              onChange={(e) => setSelectedIti(e.target.value)}
              aria-label="Filter dashboard by ITI"
            >
              <option value="all">All ITIs ({meta.itis.length})</option>
              {meta.itis.map((iti) => (
                <option key={iti.id} value={iti.id}>
                  {iti.short_name}
                </option>
              ))}
            </select>
          )}
          <select
            className="hero-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filter dashboard by academic year"
          >
            <option value="all">All Academic Years</option>
            {(meta.academic_years || []).map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-hero-white"
            onClick={handleQuickExport}
            disabled={exporting}
          >
            <Download size={15} />
            {exporting ? "Exporting..." : "Export CSV"}
          </button>
          {(isItiAdmin || isSuperAdmin) && (
            <button type="button" className="btn btn-hero-white" onClick={onQuickAdd}>
              <UserPlus size={15} />
              Add Beneficiary
            </button>
          )}
        </div>
      </div>

      {/* Actionable Pending Requests Banner */}
      {(kpis.pending_count || 0) > 0 && (
        <div
          className="notice-banner"
          style={{
            background: "#fef6e6",
            borderColor: "#f7d99c",
            color: "#92400e",
            justifyContent: "space-between",
            flexWrap: "wrap",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
            <Clock size={18} />
            <span>
              <strong>{kpis.pending_count} pending beneficiary request(s)</strong> are awaiting
              verification and approval.
            </span>
          </span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate("approvals")}
          >
            Review Pending Requests
            <ArrowUpRight size={14} />
          </button>
        </div>
      )}

      {/* Primary KPI Row */}
      <div className="stats-grid">
        <StatCard
          label="Total Beneficiaries"
          value={total}
          sub={`${kpis.female_count || 0} Female · ${kpis.male_count || 0} Male`}
          icon={GraduationCap}
          accent="#1d70b8"
          iconBg="#e3f0fc"
          iconColor="#1d70b8"
        />
        <StatCard
          label="SC / ST Distribution"
          value={`${kpis.sc_count || 0} / ${kpis.st_count || 0}`}
          sub={`SC ${scPct}% · ST ${stPct}% of records`}
          icon={Users}
          accent="#6d28d9"
          iconBg="#ede9fe"
          iconColor="#5b21b6"
        />
        <StatCard
          label="Disbursed / Completed"
          value={(kpis.disbursed_count || 0) + (kpis.completed_count || 0)}
          sub={`${kpis.pending_count || 0} pending verification`}
          icon={CheckCircle2}
          accent="#15803d"
          iconBg="#eaf8ee"
          iconColor="#15803d"
        />
        <StatCard
          label="Total Scholarship Aid"
          value={formatCurrency(kpis.total_scholarship_amount)}
          sub={`Disbursed: ${formatCurrency(kpis.disbursed_amount)}`}
          icon={IndianRupee}
          accent="#0f766e"
          iconBg="#e6f7f5"
          iconColor="#0f766e"
        />
      </div>

      {/* Super Admin extra system row */}
      {isSuperAdmin && kpis.users_summary && (
        <div className="stats-grid" style={{ marginBottom: 22 }}>
          <StatCard
            label="Registered ITIs"
            value={kpis.total_itis}
            sub={`${kpis.active_itis} active institutes`}
            icon={Building2}
            accent="#0b2545"
            iconBg="#e8eef5"
            iconColor="#0b2545"
          />
          <StatCard
            label="System User Accounts"
            value={kpis.users_summary.total_users}
            sub={`${kpis.users_summary.active_users} active accounts`}
            icon={ShieldCheck}
            accent="#2589d8"
            iconBg="#e3f0fc"
            iconColor="#1d70b8"
          />
          <StatCard
            label="ITI Admin Accounts"
            value={kpis.users_summary.iti_admins}
            sub="Institute-isolated access"
            icon={Users}
            accent="#0284c7"
            iconBg="#e0f2fe"
            iconColor="#0369a1"
          />
          <StatCard
            label="District Officers"
            value={kpis.users_summary.district_officers}
            sub={`${kpis.users_summary.super_admins} Super Admin(s)`}
            icon={Clock}
            accent="#d97706"
            iconBg="#fef6e6"
            iconColor="#b45309"
          />
        </div>
      )}

      {/* Charts Grid */}
      <div className="charts-grid">
        {!isItiAdmin ? (
          <div className="card col-span-8">
            <div className="card-header">
              <div>
                <h3>ITI-Wise SC/ST Beneficiary Comparison</h3>
                <p>Live distribution across all Industrial Training Institutes</p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onNavigate("comparison")}
              >
                Full Matrix
                <ArrowUpRight size={14} />
              </button>
            </div>
            <div className="card-body">
              <div className="chart-container">
                <ItiStackedBarChart data={charts.by_iti || []} />
              </div>
            </div>
          </div>
        ) : (
          <div className="card col-span-8">
            <div className="card-header">
              <div>
                <h3>Course-Wise SC/ST Enrollment</h3>
                <p>Breakdown of trades in {user.iti_short_name} ITI</p>
              </div>
            </div>
            <div className="card-body">
              <div className="chart-container">
                <CourseBarChart data={charts.by_course || []} />
              </div>
            </div>
          </div>
        )}

        <div className="card col-span-4">
          <div className="card-header">
            <div>
              <h3>Category Breakdown (SC / ST)</h3>
              <p>Proportion of verified beneficiaries</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <CategoryDoughnutChart data={charts.by_category || []} />
            </div>
          </div>
        </div>

        <div className="card col-span-6">
          <div className="card-header">
            <div>
              <h3>Academic Year Enrollment Trend</h3>
              <p>Year-over-year beneficiary growth trajectory</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container chart-container-sm">
              <YearTrendChart data={charts.by_year || []} />
            </div>
          </div>
        </div>

        <div className="card col-span-6">
          <div className="card-header">
            <div>
              <h3>Beneficiary Status Pipeline</h3>
              <p>Approval &amp; disbursement lifecycle</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container chart-container-sm">
              <StatusDoughnutChart data={charts.by_status || []} />
            </div>
          </div>
        </div>

        {!isItiAdmin && (
          <div className="card col-span-8">
            <div className="card-header">
              <div>
                <h3>Course-Wise SC/ST Participation</h3>
                <p>Most enrolled vocational trades across selected ITIs</p>
              </div>
            </div>
            <div className="card-body">
              <div className="chart-container">
                <CourseBarChart data={charts.by_course || []} />
              </div>
            </div>
          </div>
        )}

        <div className={`card ${!isItiAdmin ? "col-span-4" : "col-span-12"}`}>
          <div className="card-header">
            <div>
              <h3>Gender Distribution</h3>
              <p>Representation across enrolled students</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <GenderBarChart data={charts.by_gender || []} />
            </div>
          </div>
        </div>
      </div>

      {/* Recent Beneficiaries Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3>Recently Registered Beneficiaries</h3>
            <p>Latest entries stored in the centralised MySQL database</p>
          </div>
          <button
            type="button"
            className="btn btn-light btn-sm"
            onClick={() => onNavigate("beneficiaries")}
          >
            View All Records
            <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="table-wrap">
          {recent.length === 0 ? (
            <div className="empty-state">
              <h4>No beneficiary records found</h4>
              <p>Adjust your filters or add a new student beneficiary.</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  {!isItiAdmin && <th>ITI</th>}
                  <th>Category</th>
                  <th>Course</th>
                  <th>Academic Year</th>
                  <th>Scholarship</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="code-tag">{row.student_id}</span>
                    </td>
                    <td style={{ fontWeight: 600, color: "#0b2545" }}>{row.name}</td>
                    {!isItiAdmin && <td>{row.iti_short_name}</td>}
                    <td>
                      <span className={row.category === "SC" ? "badge badge-sc" : "badge badge-st"}>
                        {row.category}
                      </span>
                    </td>
                    <td>{row.course}</td>
                    <td>{row.academic_year}</td>
                    <td style={{ fontWeight: 600 }}>{formatCurrency(row.scholarship_amount)}</td>
                    <td>
                      <span className={getStatusBadgeClass(row.beneficiary_status)}>
                        {row.beneficiary_status}
                      </span>
                    </td>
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
