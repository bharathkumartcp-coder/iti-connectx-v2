import React, { useCallback, useEffect, useState } from "react";
import { Plus, Edit3, Trash2, Search } from "lucide-react";
import { api } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import UserModal from "../components/UserModal.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import { formatDate } from "../utils/format.js";

export default function UserManagementPage({ currentUser }) {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [itis, setItis] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [editingUser, setEditingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api
      .get("/itis")
      .then((res) => setItis(res.itis || []))
      .catch(() => {});
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (roleFilter !== "all") params.role = roleFilter;
      const res = await api.get("/users", params);
      setUsers(res.users || []);
    } catch (err) {
      toast.error(err.message || "Failed to load user accounts.");
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, toast]);

  useEffect(() => {
    const t = window.setTimeout(loadUsers, 250);
    return () => window.clearTimeout(t);
  }, [loadUsers]);

  const handleToggleActive = async (target) => {
    try {
      const res = await api.put(`/users/${target.id}`, { is_active: !target.is_active });
      toast.success(res.message);
      loadUsers();
    } catch (err) {
      toast.error(err.message || "Unable to update account status.");
    }
  };

  const handleSaved = (msg) => {
    toast.success(msg);
    setModalOpen(false);
    setEditingUser(null);
    loadUsers();
  };

  const handleDelete = async () => {
    if (!deletingUser) return;
    setDeleting(true);
    try {
      const res = await api.del(`/users/${deletingUser.id}`);
      toast.success(res.message);
      setDeletingUser(null);
      loadUsers();
    } catch (err) {
      toast.error(err.message || "Failed to delete user.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <h3>System User Accounts &amp; Role Permissions ({users.length})</h3>
            <p>Manage ITI Administrators, District Skill Training Officers, and Super Admins</p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setModalMode("create");
              setEditingUser(null);
              setModalOpen(true);
            }}
          >
            <Plus size={15} />
            Create User Account
          </button>
        </div>

        <div className="filter-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search name, username, email, or ITI..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="filter-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All Roles</option>
            <option value="super_admin">Super Administrator</option>
            <option value="district_officer">District Skill Training Officer</option>
            <option value="iti_admin">ITI Administrator</option>
          </select>
        </div>

        <div className="table-wrap">
          {loading ? (
            <div className="loading-inline">
              <div className="spinner" />
              <span>Loading user accounts...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="empty-state">
              <h4>No users found</h4>
              <p>Adjust your search query or role filter.</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Data Scope / ITI</th>
                  <th>Last Login</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  return (
                    <tr key={u.id}>
                      <td className="student-name-cell">
                        <strong>
                          {u.full_name}{" "}
                          {isSelf && (
                            <span style={{ fontSize: 11, color: "#1d70b8", fontWeight: 600 }}>
                              (You)
                            </span>
                          )}
                        </strong>
                        <span>{u.email}</span>
                      </td>
                      <td>
                        <span className="code-tag">{u.username}</span>
                      </td>
                      <td>
                        <span className={`badge badge-role-${u.role}`}>{u.role_label}</span>
                      </td>
                      <td>
                        {u.role === "iti_admin"
                          ? u.iti_short_name
                            ? `${u.iti_short_name} (${u.iti_code})`
                            : "Unassigned"
                          : "All ITIs (District / State)"}
                      </td>
                      <td>{u.last_login ? formatDate(u.last_login) : "Never"}</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => !isSelf && handleToggleActive(u)}
                          disabled={isSelf}
                          className={u.is_active ? "badge badge-disbursed" : "badge badge-inactive"}
                          style={{ border: "none", cursor: isSelf ? "default" : "pointer" }}
                          title={isSelf ? "Active current session" : "Click to toggle status"}
                        >
                          {u.is_active ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td>
                        <div className="actions-cell">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit User"
                            onClick={() => {
                              setModalMode("edit");
                              setEditingUser(u);
                              setModalOpen(true);
                            }}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            title={isSelf ? "Cannot delete own account" : "Delete User"}
                            disabled={isSelf}
                            onClick={() => setDeletingUser(u)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <UserModal
        open={modalOpen}
        mode={modalMode}
        initialData={editingUser}
        itis={itis}
        onClose={() => {
          setModalOpen(false);
          setEditingUser(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmModal
        open={Boolean(deletingUser)}
        title="Delete User Account"
        message={
          deletingUser
            ? `Permanently delete user account '${deletingUser.username}' (${deletingUser.full_name})?`
            : ""
        }
        confirmLabel="Delete Account"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeletingUser(null)}
      />
    </div>
  );
}
