import React, { useCallback, useEffect, useState } from "react";
import { Plus, Edit3, Trash2, Building2 } from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import ItiModal from "../components/ItiModal.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import { formatCurrency } from "../utils/format.js";

export default function ItiManagementPage() {
  const toast = useToast();
  const [itis, setItis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [editingIti, setEditingIti] = useState(null);
  const [deletingIti, setDeletingIti] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadItis = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/itis");
      setItis(res.itis || []);
    } catch (err) {
      toast.error(err.message || "Failed to load ITIs.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadItis();
  }, [loadItis]);

  const handleSaved = (msg) => {
    toast.success(msg);
    setModalOpen(false);
    setEditingIti(null);
    loadItis();
  };

  const handleDelete = async () => {
    if (!deletingIti) return;
    setDeleting(true);
    try {
      const res = await api.del(`/itis/${deletingIti.id}`);
      toast.success(res.message);
      setDeletingIti(null);
      loadItis();
    } catch (err) {
      toast.error(err.message || "Unable to delete ITI.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <h3>Participating Industrial Training Institutes ({itis.length})</h3>
            <p>Create, edit, and monitor institute accounts connected to ITI ConnectX</p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setModalMode("create");
              setEditingIti(null);
              setModalOpen(true);
            }}
          >
            <Plus size={15} />
            Add New ITI
          </button>
        </div>

        <div className="table-wrap">
          {loading ? (
            <div className="loading-inline">
              <div className="spinner" />
              <span>Loading institutes...</span>
            </div>
          ) : itis.length === 0 ? (
            <div className="empty-state">
              <Building2 size={32} />
              <h4>No ITIs registered</h4>
              <p>Add your first Industrial Training Institute to begin onboarding students.</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Institute Name</th>
                  <th>Principal</th>
                  <th>Contact</th>
                  <th>Beneficiaries</th>
                  <th>SC / ST</th>
                  <th>Admin Users</th>
                  <th>Total Aid</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {itis.map((iti) => (
                  <tr key={iti.id}>
                    <td>
                      <span className="code-tag">{iti.code}</span>
                    </td>
                    <td className="student-name-cell">
                      <strong>{iti.short_name}</strong>
                      <span>{iti.name}</span>
                    </td>
                    <td>{iti.principal_name || "—"}</td>
                    <td className="student-name-cell">
                      <span>{iti.contact_phone || "—"}</span>
                      <span>{iti.contact_email || "—"}</span>
                    </td>
                    <td style={{ fontWeight: 700 }}>
                      {iti.beneficiary_count}{" "}
                      <span style={{ color: "#6c7f99", fontWeight: 400, fontSize: 11.5 }}>
                        / {iti.capacity}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-sc">{iti.sc_count} SC</span>{" "}
                      <span className="badge badge-st">{iti.st_count} ST</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{iti.user_count}</td>
                    <td style={{ fontWeight: 600 }}>{formatCurrency(iti.total_scholarship)}</td>
                    <td>
                      <span className={iti.is_active ? "badge badge-disbursed" : "badge badge-inactive"}>
                        {iti.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="actions-cell">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit ITI"
                          onClick={() => {
                            setModalMode("edit");
                            setEditingIti(iti);
                            setModalOpen(true);
                          }}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Delete ITI"
                          onClick={() => setDeletingIti(iti)}
                        >
                          <Trash2 size={15} />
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

      <ItiModal
        open={modalOpen}
        mode={modalMode}
        initialData={editingIti}
        onClose={() => {
          setModalOpen(false);
          setEditingIti(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmModal
        open={Boolean(deletingIti)}
        title="Delete ITI"
        message={
          deletingIti
            ? `Delete ${deletingIti.name} (${deletingIti.code})? ITIs with existing beneficiary records cannot be deleted and should be deactivated instead.`
            : ""
        }
        confirmLabel="Delete ITI"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeletingIti(null)}
      />
    </div>
  );
}
