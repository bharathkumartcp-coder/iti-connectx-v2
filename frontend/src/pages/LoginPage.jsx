import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  Database,
  BarChart3,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Building2,
  UserPlus,
} from "lucide-react";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

const DEMO_ACCOUNTS = [
  {
    role: "Super Administrator",
    badge: "super_admin",
    username: "superadmin",
    password: "Admin@123",
    desc: "System stats, ITI & user management",
  },
  {
    role: "District Skill Training Officer",
    badge: "district_officer",
    username: "district_officer",
    password: "Officer@123",
    desc: "All 5 ITIs consolidated analytics",
  },
  {
    role: "ITI Admin · Nagercoil",
    badge: "iti_admin",
    username: "iti_nagercoil",
    password: "Iti@123",
    desc: "Scoped strictly to Nagercoil ITI",
  },
];

const EMPTY_REGISTER = {
  full_name: "",
  username: "",
  email: "",
  role: "iti_admin",
  iti_id: "",
  designation: "",
  password: "",
  confirm_password: "",
};

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState("login"); // "login" | "register"
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Registration state
  const [regForm, setRegForm] = useState(EMPTY_REGISTER);
  const [regErrors, setRegErrors] = useState({});
  const [publicItis, setPublicItis] = useState([]);
  const [loadingItis, setLoadingItis] = useState(false);

  useEffect(() => {
    if (mode !== "register" || publicItis.length > 0) return;
    setLoadingItis(true);
    api
      .get("/auth/public-itis")
      .then((res) => {
        const list = res.itis || [];
        setPublicItis(list);
        if (list.length > 0) {
          setRegForm((prev) => ({
            ...prev,
            iti_id: prev.iti_id || String(list[0].id),
          }));
        }
      })
      .catch((err) => {
        setError(
          err.message || "Unable to load ITI list. Please verify the backend and MySQL are running."
        );
      })
      .finally(() => setLoadingItis(false));
  }, [mode, publicItis.length]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    if (nextMode === "register") {
      setSuccessMsg("");
      setRegErrors({});
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    if (!identifier.trim() || !password) {
      setError("Please enter both username/email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await login(identifier.trim(), password);
      toast.success(data.message || "Signed in successfully.");
    } catch (err) {
      setError(err.message || "Unable to sign in. Please verify your credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegChange = (field, value) => {
    setRegForm((prev) => ({ ...prev, [field]: value }));
    if (regErrors[field]) {
      setRegErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    const clientErrors = {};
    if (regForm.full_name.trim().length < 2) {
      clientErrors.full_name = "Enter your full name (at least 2 characters).";
    }
    if (!regForm.username.trim()) {
      clientErrors.username = "Choose a username.";
    }
    if (!regForm.email.trim()) {
      clientErrors.email = "Enter a valid email address.";
    }
    if (regForm.role === "iti_admin" && !regForm.iti_id) {
      clientErrors.iti_id = "Select your Industrial Training Institute.";
    }
    if (regForm.password.length < 6) {
      clientErrors.password = "Password must be at least 6 characters.";
    }
    if (regForm.password !== regForm.confirm_password) {
      clientErrors.confirm_password = "Passwords do not match.";
    }
    if (Object.keys(clientErrors).length > 0) {
      setRegErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setRegErrors({});
    try {
      const payload = {
        full_name: regForm.full_name.trim(),
        username: regForm.username.trim().toLowerCase(),
        email: regForm.email.trim().toLowerCase(),
        role: regForm.role,
        iti_id: regForm.role === "iti_admin" ? Number(regForm.iti_id) : null,
        designation: regForm.designation.trim(),
        password: regForm.password,
        confirm_password: regForm.confirm_password,
      };
      const res = await api.post("/auth/register", payload);
      const createdUsername = res.user?.username || payload.username;
      toast.success("Account created! Please sign in below.");
      setSuccessMsg(
        `Account '${createdUsername}' created successfully. Enter your password to sign in.`
      );
      setIdentifier(createdUsername);
      setPassword("");
      setRegForm({
        ...EMPTY_REGISTER,
        iti_id: publicItis[0]?.id ? String(publicItis[0].id) : "",
      });
      setMode("login");
    } catch (err) {
      if (err.details) setRegErrors(err.details);
      setError(err.message || "Unable to create account.");
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemo = (acct) => {
    setMode("login");
    setIdentifier(acct.username);
    setPassword(acct.password);
    setError("");
    setSuccessMsg("");
  };

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="login-hero-content">
          <div className="login-kicker">
            <ShieldCheck size={14} />
            Hackathon Problem Statement · KKH-37
          </div>

          <h1>ITI ConnectX</h1>
          <p className="lead">
            Unified Beneficiary Intelligence &amp; Management Platform for centralised
            collection, verification, and real-time analytics of SC/ST student
            beneficiaries across Industrial Training Institutes.
          </p>

          <div className="feature-list">
            <div className="feature-item">
              <div className="feature-icon">
                <Database size={17} />
              </div>
              <div>
                <strong>Single Centralised MySQL Repository</strong>
                <span>
                  Eliminates fragmented phone calls, letters, and email spreadsheets
                  across Nagercoil, Thuckalay, Kuzhithurai, Marthandam &amp; Colachel ITIs.
                </span>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">
                <BarChart3 size={17} />
              </div>
              <div>
                <strong>Live District &amp; Course Intelligence</strong>
                <span>
                  Every KPI card and Chart.js visual is computed dynamically from live
                  beneficiary records in the database.
                </span>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">
                <Lock size={17} />
              </div>
              <div>
                <strong>Role-Based Access &amp; ITI Data Isolation</strong>
                <span>
                  Strict API-level isolation ensures ITI Admins access only their own
                  institute while officers see district-wide insights.
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="login-hero-footer">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Building2 size={14} />
            Department of Skill Training · Kanyakumari District (Demo Portal)
          </span>
          <span>Fictional demonstration data only</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card" style={{ maxWidth: mode === "register" ? 500 : 440 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <div className="brand-mark" style={{ width: 38, height: 38, borderRadius: 10 }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <strong style={{ fontSize: 15, color: "#0b2545", display: "block" }}>
                ITI ConnectX Access Portal
              </strong>
              <span style={{ fontSize: 11.5, color: "#6c7f99" }}>
                Authenticated REST API · PBKDF2 Password Security
              </span>
            </div>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={`auth-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={`auth-tab ${mode === "register" ? "active" : ""}`}
              onClick={() => switchMode("register")}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="login-error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="login-success" role="status">
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === "login" ? (
            <>
              <h2>Welcome back</h2>
              <p className="subtitle" style={{ marginBottom: 18 }}>
                Sign in with your ITI, District Officer, or Super Admin credentials.
              </p>

              <form onSubmit={handleLogin} style={{ display: "grid", gap: 14 }}>
                <div className="form-group">
                  <label htmlFor="login-identifier">Username or Official Email</label>
                  <input
                    id="login-identifier"
                    type="text"
                    className="form-control"
                    placeholder="e.g., district_officer"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="login-password">Password</label>
                  <div className="password-wrap">
                    <input
                      id="login-password"
                      type={showPw ? "text" : "password"}
                      className="form-control"
                      style={{ paddingRight: 40 }}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? "Hide password" : "Show password"}
                    >
                      {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: "100%", padding: "11px 16px", marginTop: 4 }}
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <span className="spinner spinner-sm" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign In to Dashboard
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>

              <p className="auth-switch-hint">
                New to ITI ConnectX?
                <button
                  type="button"
                  className="auth-switch-link"
                  onClick={() => switchMode("register")}
                >
                  Create an account
                </button>
              </p>

              <div className="demo-box">
                <div className="demo-box-title">Quick-Fill Demo Accounts (Click to Autofill)</div>
                <div className="demo-grid">
                  {DEMO_ACCOUNTS.map((acct) => (
                    <button
                      key={acct.username}
                      type="button"
                      className="demo-pill"
                      onClick={() => applyDemo(acct)}
                    >
                      <div>
                        <strong>{acct.role}</strong>
                        <span>
                          {acct.username} / {acct.password} · {acct.desc}
                        </span>
                      </div>
                      <span className={`badge badge-role-${acct.badge}`}>Use</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <h2>Create an account</h2>
              <p className="subtitle" style={{ marginBottom: 18 }}>
                Register your ITI Admin or District Officer account, then sign in to begin.
              </p>

              <form onSubmit={handleRegister} className="form-grid" style={{ gap: 12 }}>
                <div className="form-group full">
                  <label htmlFor="reg-name">
                    Full Name <span className="req">*</span>
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    className={`form-control ${regErrors.full_name ? "has-error" : ""}`}
                    placeholder="e.g., Bharath Kumar S"
                    value={regForm.full_name}
                    onChange={(e) => handleRegChange("full_name", e.target.value)}
                  />
                  {regErrors.full_name && <span className="field-error">{regErrors.full_name}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="reg-username">
                    Username <span className="req">*</span>
                  </label>
                  <input
                    id="reg-username"
                    type="text"
                    className={`form-control ${regErrors.username ? "has-error" : ""}`}
                    placeholder="e.g., bharath_iti"
                    autoComplete="username"
                    value={regForm.username}
                    onChange={(e) => handleRegChange("username", e.target.value)}
                  />
                  {regErrors.username && <span className="field-error">{regErrors.username}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="reg-email">
                    Official Email <span className="req">*</span>
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    className={`form-control ${regErrors.email ? "has-error" : ""}`}
                    placeholder="name@iti.gov.in"
                    autoComplete="email"
                    value={regForm.email}
                    onChange={(e) => handleRegChange("email", e.target.value)}
                  />
                  {regErrors.email && <span className="field-error">{regErrors.email}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="reg-role">
                    Account Role <span className="req">*</span>
                  </label>
                  <select
                    id="reg-role"
                    className="form-control"
                    value={regForm.role}
                    onChange={(e) => handleRegChange("role", e.target.value)}
                  >
                    <option value="iti_admin">ITI Administrator</option>
                    <option value="district_officer">District Officer</option>
                  </select>
                </div>

                {regForm.role === "iti_admin" ? (
                  <div className="form-group">
                    <label htmlFor="reg-iti">
                      Select ITI <span className="req">*</span>
                    </label>
                    <select
                      id="reg-iti"
                      className={`form-control ${regErrors.iti_id ? "has-error" : ""}`}
                      value={regForm.iti_id}
                      onChange={(e) => handleRegChange("iti_id", e.target.value)}
                      disabled={loadingItis}
                    >
                      <option value="">{loadingItis ? "Loading ITIs..." : "Choose ITI..."}</option>
                      {publicItis.map((iti) => (
                        <option key={iti.id} value={iti.id}>
                          {iti.short_name} ({iti.code})
                        </option>
                      ))}
                    </select>
                    {regErrors.iti_id && <span className="field-error">{regErrors.iti_id}</span>}
                  </div>
                ) : (
                  <div className="form-group">
                    <label htmlFor="reg-designation">Designation</label>
                    <input
                      id="reg-designation"
                      type="text"
                      className="form-control"
                      placeholder="District Skill Officer"
                      value={regForm.designation}
                      onChange={(e) => handleRegChange("designation", e.target.value)}
                    />
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="reg-password">
                    Password <span className="req">*</span>
                  </label>
                  <input
                    id="reg-password"
                    type={showPw ? "text" : "password"}
                    className={`form-control ${regErrors.password ? "has-error" : ""}`}
                    placeholder="Min. 6 characters"
                    autoComplete="new-password"
                    value={regForm.password}
                    onChange={(e) => handleRegChange("password", e.target.value)}
                  />
                  {regErrors.password && <span className="field-error">{regErrors.password}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="reg-confirm">
                    Confirm Password <span className="req">*</span>
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPw ? "text" : "password"}
                    className={`form-control ${regErrors.confirm_password ? "has-error" : ""}`}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    value={regForm.confirm_password}
                    onChange={(e) => handleRegChange("confirm_password", e.target.value)}
                  />
                  {regErrors.confirm_password && (
                    <span className="field-error">{regErrors.confirm_password}</span>
                  )}
                </div>

                <div className="form-group full" style={{ marginTop: 4 }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: "100%", padding: "11px 16px" }}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <span className="spinner spinner-sm" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        <UserPlus size={16} />
                        Create Account &amp; Continue to Sign In
                      </>
                    )}
                  </button>
                </div>
              </form>

              <p className="auth-switch-hint">
                Already have an account?
                <button
                  type="button"
                  className="auth-switch-link"
                  onClick={() => switchMode("login")}
                >
                  Sign in here
                </button>
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
