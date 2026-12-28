import React, { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import { ItiStackedBarChart, CourseBarChart } from "../components/Charts.jsx";
import { formatCurrency } from "../utils/format.js";

export default function ItiComparisonPage() {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [matrix, setMatrix] = useState([]);
  const [years, setYears] = useState([]);
  const [year, setYear] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/beneficiaries/meta")
      .then((res) => setYears(res.academic_years || []))
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, compRes] = await Promise.all([
        api.get("/dashboard/summary", { academic_year: year }),
        api.get("/dashboard/comparison", { academic_year: year }),
      ]);
      setSummary(sumRes);
      setMatrix(compRes.matrix || []);
    } catch (err) {
      toast.error(err.message || "Failed to load ITI comparison analytics.");
    } finally {
      setLoading(false);
    }
  }, [year, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadSummary = async () => {
    try {
      const filename = await api.downloadCsv("/reports/summary.csv", { academic_year: year });
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err.message || "Failed to download ITI summary.");
    }
  };

  if (loading && !summary) {
    return (
      <div className="loading-inline">
        <div className="spinner" />
        <span>Loading cross-institute analytics...</span>
      </div>
    );
  }

  const byIti = summary?.charts?.by_iti || [];
  const byCourse = summary?.charts?.by_course || [];

  return (
    <div>
      <div className="page-hero">
        <div>
          <h2>Cross-ITI Performance &amp; Course Matrix</h2>
          <p>
            Side-by-side comparison of beneficiary coverage, SC/ST ratio, gender balance,
            and trade enrollment across all ITIs.
          </p>
        </div>
        <div className="hero-actions">
          <select
            className="hero-select"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            <option value="all">All Academic Years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-hero-white" onClick={handleDownloadSummary}>
            <Download size={15} />
            Export ITI Summary CSV
          </button>
        </div>
      </div>

      {/* Charts */}
      <div className="charts-grid">
        <div className="card col-span-6">
          <div className="card-header">
            <div>
              <h3>ITI-Wise Beneficiary Volume</h3>
              <p>Stacked SC and ST counts per institute</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ItiStackedBarChart data={byIti} />
            </div>
          </div>
        </div>
        <div className="card col-span-6">
          <div className="card-header">
            <div>
              <h3>Course-Wise SC/ST Demand</h3>
              <p>Comparison across vocational trades</p>
            </div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <CourseBarChart data={byCourse} />
            </div>
          </div>
        </div>
      </div>

      {/* ITI Scorecard Table */}
      <div className="card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <div>
            <h3>ITI-Wise Beneficiary Scorecard</h3>
            <p>Includes capacity utilization, verification backlog, and aid allocation</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ITI Code</th>
                <th>Institute Name</th>
                <th>Total</th>
                <th>SC</th>
                <th>ST</th>
                <th>Female %</th>
                <th>Disbursed</th>
                <th>Pending</th>
                <th>Total Aid</th>
                <th style={{ minWidth: 140 }}>SC/ST Share of Cap.</th>
              </tr>
            </thead>
            <tbody>
              {byIti.map((iti) => {
                const femalePct = iti.total ? Math.round((iti.female_count / iti.total) * 100) : 0;
                const utilPct = iti.capacity ? Math.min(100, Math.round((iti.total / iti.capacity) * 100)) : 0;
                return (
                  <tr key={iti.id}>
                    <td>
                      <span className="code-tag">{iti.code}</span>
                    </td>
                    <td className="student-name-cell">
                      <strong>{iti.short_name}</strong>
                      <span>{iti.name}</span>
                    </td>
                    <td style={{ fontWeight: 700 }}>{iti.total}</td>
                    <td>
                      <span className="badge badge-sc">{iti.sc_count}</span>
                    </td>
                    <td>
                      <span className="badge badge-st">{iti.st_count}</span>
                    </td>
                    <td>{femalePct}%</td>
                    <td style={{ color: "#15803d", fontWeight: 600 }}>{iti.disbursed_count}</td>
                    <td style={{ color: "#b45309", fontWeight: 600 }}>{iti.pending_count}</td>
                    <td style={{ fontWeight: 600 }}>{formatCurrency(iti.total_amount)}</td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${utilPct}%` }} />
                        </div>
                        <span style={{ fontSize: 11.5, fontWeight: 600, minWidth: 32 }}>
                          {utilPct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Course x ITI Breakdown */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3>ITI × Course Enrollment Breakdown</h3>
            <p>Granular trade-level counts across institutes ({matrix.length} active pairs)</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ITI</th>
                <th>Course / Trade</th>
                <th>Total Students</th>
                <th>SC Count</th>
                <th>ST Count</th>
              </tr>
            </thead>
            <tbody>
              {matrix.map((row, idx) => (
                <tr key={`${row.iti_id}-${row.course}-${idx}`}>
                  <td style={{ fontWeight: 600, color: "#0b2545" }}>{row.iti_short_name}</td>
                  <td>{row.course}</td>
                  <td style={{ fontWeight: 700 }}>{row.total}</td>
                  <td>
                    <span className="badge badge-sc">{row.sc_count}</span>
                  </td>
                  <td>
                    <span className="badge badge-st">{row.st_count}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
