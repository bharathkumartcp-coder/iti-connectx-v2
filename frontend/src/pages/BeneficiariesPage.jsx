import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Download,
  Eye,
  Edit3,
  Trash2,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Info,
} from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import BeneficiaryModal from "../components/BeneficiaryModal.jsx";
import BeneficiaryViewModal from "../components/BeneficiaryViewModal.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import { formatCurrency, getStatusBadgeClass } from "../utils/format.js";

export default function BeneficiariesPage({ user, openCreateTrigger = 0 }) {
  const toast = useToast();
  const isItiAdmin = user.role === "iti_admin";
  const isDistrictOfficer = user.role === "district_officer";
  const canModify = user.role === "iti_admin" || user.role === "super_admin";

  const [meta, setMeta] = useState({
    itis: [],
    courses: [],
    academic_years: [],
    categories: ["SC", "ST"],
    genders: ["Male", "Female", "Other"],
    statuses: [],
  });
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    page_size: 10,
    total: 0,
    total_pages: 1,
  });

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    iti_id: "all",
    category: "all",
    gender: "all",
    course: "all",
    academic_year: "all",
    status: "all",
    sort_by: "created_at",
    sort_dir: "desc",
    page: 1,
    page_size: 10,
  });

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [editingRecord, setEditingRecord] = useState(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api
      .get("/beneficiaries/meta")
      .then((res) => setMeta(res))
      .catch(() => {});
  }, []);

  // Trigger quick-add modal if opened from dashboard button
  useEffect(() => {
    if (openCreateTrigger > 0 && canModify) {
      setModalMode("create");
      setEditingRecord(null);
      setModalOpen(true);
    }
  }, [openCreateTrigger, canModify]);

  // Debounce search input
  useEffect(() => {
    const t = window.setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 }
      );
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = { ...filters };
      Object.keys(params).forEach((k) => {
        if (params[k] === "all" || params[k] === "") delete params[k];
      });
      const res = await api.get("/beneficiaries", params);
      setItems(res.items || []);
      setPagination(res.pagination);
    } catch (err) {
      toast.error(err.message || "Unable to load beneficiary records.");
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const resetFilters = () => {
    setSearchInput("");
    setFilters({
      search: "",
      iti_id: "all",
      category: "all",
      gender: "all",
      course: "all",
      academic_year: "all",
      status: "all",
      sort_by: "created_at",
      sort_dir: "desc",
      page: 1,
      page_size: 10,
    });
  };

  const handleSort = (column) => {
    setFilters((prev) => ({
      ...prev,
      sort_by: column,
      sort_dir: prev.sort_by === column && prev.sort_dir === "asc" ? "desc" : "asc",
      page: 1,
    }));
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = { ...filters };
      delete params.page;
      delete params.page_size;
      delete params.sort_by;
      delete params.sort_dir;
      Object.keys(params).forEach((k) => {
        if (params[k] === "all" || params[k] === "") delete params[k];
      });
      const filename = await api.downloadCsv("/reports/beneficiaries.csv", params);
      toast.success(`Exported ${filename}`);
    } catch (err) {
      toast.error(err.message || "Failed to export CSV.");
    } finally {
      setExporting(false);
    }
  };

  const handleSaved = (message) => {
    toast.success(message);
    setModalOpen(false);
    setEditingRecord(null);
    fetchRecords();
  };

  const handleDeleteConfirm = async () => {
    if (!deletingRecord) return;
    setDeleting(true);
    try {
      const res = await api.del(`/beneficiaries/${deletingRecord.id}`);
      toast.success(res.message);
      setDeletingRecord(null);
      fetchRecords();
    } catch (err) {
      toast.error(err.message || "Failed to delete beneficiary record.");
    } finally {
      setDeleting(false);
    }
  };

  const SortHeader = ({ col, label }) => (
    <th className="sortable" onClick={() => handleSort(col)}>
      <span className="sort-inner">
        {label}
        <ArrowUpDown
          size={12}
          color={filters.sort_by === col ? "#1d70b8" : "#94a3b8"}
        />
      </span>
    </th>
  );

  return (
    <div>
      {isDistrictOfficer && (
        <div className="notice-banner">
          <Info size={17} />
          <span>
            <strong>Consolidated Read-Only View:</strong> As District Skill Training Officer, you
            can inspect, search, filter, and download reports for all ITIs. Modifications are
            managed by respective ITI Administrators or Super Admins.
          </span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h3>
              {isItiAdmin
                ? `${user.iti_short_name} ITI — Beneficiary Records`
                : "Consolidated SC/ST Beneficiary Records"}
            </h3>
            <p>
              Showing {items.length} of {pagination.total} verified record(s) from MySQL
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-light btn-sm"
              onClick={handleExport}
              disabled={exporting}
            >
              <Download size={14} />
              {exporting ? "Exporting..." : "Export Filtered CSV"}
            </button>
            {canModify && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setModalMode("create");
                  setEditingRecord(null);
                  setModalOpen(true);
                }}
              >
                <Plus size={15} />
                Register Beneficiary
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="filter-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search name, Student ID, Admission No., Course..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          {!isItiAdmin && (
            <select
              className="filter-select"
              value={filters.iti_id}
              onChange={(e) => updateFilter("iti_id", e.target.value)}
              aria-label="Filter by ITI"
            >
              <option value="all">All ITIs</option>
              {meta.itis.map((iti) => (
                <option key={iti.id} value={iti.id}>
                  {iti.short_name}
                </option>
              ))}
            </select>
          )}

          <select
            className="filter-select"
            value={filters.category}
            onChange={(e) => updateFilter("category", e.target.value)}
            aria-label="Filter by Category"
          >
            <option value="all">All Categories</option>
            <option value="SC">SC</option>
            <option value="ST">ST</option>
          </select>

          <select
            className="filter-select"
            value={filters.gender}
            onChange={(e) => updateFilter("gender", e.target.value)}
            aria-label="Filter by Gender"
          >
            <option value="all">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>

          <select
            className="filter-select"
            value={filters.course}
            onChange={(e) => updateFilter("course", e.target.value)}
            aria-label="Filter by Course"
          >
            <option value="all">All Courses</option>
            {meta.courses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={filters.academic_year}
            onChange={(e) => updateFilter("academic_year", e.target.value)}
            aria-label="Filter by Academic Year"
          >
            <option value="all">All Years</option>
            {meta.academic_years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={filters.status}
            onChange={(e) => updateFilter("status", e.target.value)}
            aria-label="Filter by Status"
          >
            <option value="all">All Statuses</option>
            {meta.statuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-light btn-sm"
            onClick={resetFilters}
            title="Clear all filters"
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>

        {/* Data Table */}
        <div className="table-wrap">
          {loading ? (
            <div className="loading-inline">
              <div className="spinner" />
              <span>Loading beneficiary records...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <h4>No matching beneficiary records</h4>
              <p>Try adjusting your search query or clearing active filters.</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <SortHeader col="student_id" label="Student ID" />
                  <SortHeader col="name" label="Student Name" />
                  {!isItiAdmin && <SortHeader col="iti_name" label="ITI" />}
                  <SortHeader col="admission_number" label="Admission No." />
                  <SortHeader col="gender" label="Gender" />
                  <SortHeader col="category" label="Category" />
                  <SortHeader col="course" label="Course" />
                  <SortHeader col="academic_year" label="Year" />
                  <SortHeader col="scholarship_amount" label="Amount" />
                  <SortHeader col="beneficiary_status" label="Status" />
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="code-tag">{row.student_id}</span>
                    </td>
                    <td className="student-name-cell">
                      <strong>{row.name}</strong>
                      <span>{row.phone || row.email || "No contact listed"}</span>
                    </td>
                    {!isItiAdmin && <td>{row.iti_short_name}</td>}
                    <td style={{ fontFamily: "ui-monospace, monospace", fontSize: 12 }}>
                      {row.admission_number}
                    </td>
                    <td>{row.gender}</td>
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
                    <td>
                      <div className="actions-cell">
                        <button
                          type="button"
                          className="icon-btn"
                          title="View Details"
                          onClick={() => setViewingRecord(row)}
                        >
                          <Eye size={15} />
                        </button>
                        {canModify && (
                          <>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Edit Record"
                              onClick={() => {
                                setModalMode("edit");
                                setEditingRecord(row);
                                setModalOpen(true);
                              }}
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="Delete Record"
                              onClick={() => setDeletingRecord(row)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        <div className="pagination-bar">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span>
              Page <strong>{pagination.page}</strong> of{" "}
              <strong>{pagination.total_pages}</strong> ({pagination.total} total records)
            </span>
            <select
              className="filter-select"
              style={{ padding: "5px 8px", fontSize: 12 }}
              value={filters.page_size}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  page_size: Number(e.target.value),
                  page: 1,
                }))
              }
            >
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
          <div className="pagination-controls">
            <button
              type="button"
              className="btn btn-light btn-sm"
              disabled={pagination.page <= 1}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <button
              type="button"
              className="btn btn-light btn-sm"
              disabled={pagination.page >= pagination.total_pages}
              onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <BeneficiaryModal
        open={modalOpen}
        mode={modalMode}
        initialData={editingRecord}
        meta={meta}
        user={user}
        onClose={() => {
          setModalOpen(false);
          setEditingRecord(null);
        }}
        onSaved={handleSaved}
      />

      {/* View Detail Modal */}
      <BeneficiaryViewModal
        record={viewingRecord}
        canEdit={canModify}
        onEdit={(rec) => {
          setModalMode("edit");
          setEditingRecord(rec);
          setModalOpen(true);
        }}
        onClose={() => setViewingRecord(null)}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(deletingRecord)}
        title="Delete Beneficiary Record"
        message={
          deletingRecord
            ? `Are you sure you want to permanently remove ${deletingRecord.name} (${deletingRecord.student_id}) from the database? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingRecord(null)}
      />
    </div>
  );
}
