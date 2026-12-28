import React, { useEffect, useState } from "react";
import { FileSpreadsheet, Building2, BookOpen, Download } from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";

export default function ReportsPage({ user }) {
  const toast = useToast();
  const isItiAdmin = user.role === "iti_admin";

  const [meta, setMeta] = useState({ itis: [], courses: [], academic_years: [], statuses: [] });
  const [filters, setFilters] = useState({
    iti_id: "all",
    category: "all",
    course: "all",
    academic_year: "all",
    status: "all",
  });
  const [downloading, setDownloading] = useState("");

  useEffect(() => {
    api
      .get("/beneficiaries/meta")
      .then((res) => setMeta(res))
      .catch(() => {});
  }, []);

  const cleanParams = () => {
    const out = {};
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== "all") out[k] = v;
    });
    if (isItiAdmin) delete out.iti_id;
    return out;
  };

  const triggerDownload = async (key, endpoint, fallback) => {
    setDownloading(key);
    try {
      const params =
        key === "beneficiaries"
          ? cleanParams()
          : filters.academic_year !== "all"
            ? { academic_year: filters.academic_year }
            : {};
      const filename = await api.downloadCsv(endpoint, params, fallback);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err.message || "Failed to generate report.");
    } finally {
      setDownloading("");
    }
  };

  return (
    <div>
      <div className="page-hero">
        <div>
          <h2>Reports &amp; Excel-Compatible Exports</h2>
          <p>
            Generate audit-ready UTF-8 CSV reports directly from live MySQL records. All files
            open cleanly in Microsoft Excel, LibreOffice Calc, and Google Sheets.
          </p>
        </div>
      </div>

      {/* Report Filter Panel */}
      <div className="card" style={{ marginBottom: 22 }}>
        <div className="card-header">
          <div>
            <h3>Customize Report Parameters</h3>
            <p>
              {isItiAdmin
                ? `Exports are automatically scoped to ${user.iti_short_name} ITI.`
                : "Leave filters set to 'All' for consolidated district-wide reports."}
            </p>
          </div>
        </div>
        <div className="card-body">
          <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
            {!isItiAdmin && (
              <div className="form-group">
                <label>ITI Location</label>
                <select
                  className="form-control"
                  value={filters.iti_id}
                  onChange={(e) => setFilters((p) => ({ ...p, iti_id: e.target.value }))}
                >
                  <option value="all">All ITIs</option>
                  {meta.itis.map((iti) => (
                    <option key={iti.id} value={iti.id}>
                      {iti.short_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="form-group">
              <label>Category</label>
              <select
                className="form-control"
                value={filters.category}
                onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="all">Both SC &amp; ST</option>
                <option value="SC">SC Only</option>
                <option value="ST">ST Only</option>
              </select>
            </div>
            <div className="form-group">
              <label>Course / Trade</label>
              <select
                className="form-control"
                value={filters.course}
                onChange={(e) => setFilters((p) => ({ ...p, course: e.target.value }))}
              >
                <option value="all">All Courses</option>
                {meta.courses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Academic Year</label>
              <select
                className="form-control"
                value={filters.academic_year}
                onChange={(e) => setFilters((p) => ({ ...p, academic_year: e.target.value }))}
              >
                <option value="all">All Years</option>
                {meta.academic_years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Beneficiary Status</label>
              <select
                className="form-control"
                value={filters.status}
                onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="all">All Statuses</option>
                {meta.statuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Report Download Cards */}
      <div className="reports-grid">
        <div className="report-card">
          <div className="stat-icon" style={{ background: "#e3f0fc", color: "#1d70b8" }}>
            <FileSpreadsheet size={22} />
          </div>
          <h3>Detailed Beneficiary Register</h3>
          <p>
            Complete student-level export including Student ID, Name, ITI, Admission Number,
            Gender, Category, Course, Academic Year, Status, Contact, Scheme, Scholarship
            Amount, and Verification Remarks. Applies all filters selected above.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={downloading === "beneficiaries"}
            onClick={() =>
              triggerDownload(
                "beneficiaries",
                "/reports/beneficiaries.csv",
                "iti_connectx_beneficiaries.csv"
              )
            }
          >
            <Download size={15} />
            {downloading === "beneficiaries" ? "Generating..." : "Download Detailed CSV"}
          </button>
        </div>

        <div className="report-card">
          <div className="stat-icon" style={{ background: "#e6f7f5", color: "#0f766e" }}>
            <Building2 size={22} />
          </div>
          <h3>ITI-Wise Consolidated Summary</h3>
          <p>
            Executive institute summary showing capacity, total beneficiaries, SC/ST split,
            gender totals, approval/disbursement counts, pending verification backlog, and
            cumulative scholarship disbursement amounts.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={downloading === "summary"}
            onClick={() =>
              triggerDownload("summary", "/reports/summary.csv", "iti_connectx_iti_summary.csv")
            }
          >
            <Download size={15} />
            {downloading === "summary" ? "Generating..." : "Download ITI Summary CSV"}
          </button>
        </div>

        <div className="report-card">
          <div className="stat-icon" style={{ background: "#ede9fe", color: "#5b21b6" }}>
            <BookOpen size={22} />
          </div>
          <h3>Course-Wise Category Report</h3>
          <p>
            Vocational trade breakdown summarizing total students, SC vs ST enrollment,
            gender representation, and scholarship budget allocation across courses for the
            selected academic year.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={downloading === "course"}
            onClick={() =>
              triggerDownload(
                "course",
                "/reports/course-summary.csv",
                "iti_connectx_course_summary.csv"
              )
            }
          >
            <Download size={15} />
            {downloading === "course" ? "Generating..." : "Download Course CSV"}
          </button>
        </div>
      </div>
    </div>
  );
}
