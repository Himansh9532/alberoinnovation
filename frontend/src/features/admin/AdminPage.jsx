import { useEffect, useState } from "react";
import { Download, LockKeyhole, LogOut, RefreshCw, Users } from "lucide-react";
import { apiUrl } from "../../services/api-client.js";
import { createAdminCsv } from "./services/admin-export.js";
import { readJsonResponse } from "../auth/services/http-response.js";

const ADMIN_TOKEN_KEY = "skillai-admin-session";

function formatBytes(bytes) {
  if (!bytes) return "0 bytes";
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const ADMIN_UNAVAILABLE = "Admin service unavailable. Check that the API is running and try again.";

async function readResponse(response) {
  const result = await readJsonResponse(response);
  if (!result) throw Object.assign(new Error(ADMIN_UNAVAILABLE), { code: "ADMIN_UNAVAILABLE" });
  if (!response.ok) {
    throw Object.assign(new Error(result.error || "The request could not be completed."), {
      code: result.code,
    });
  }
  return result;
}

async function adminFetch(path, options) {
  try {
    return await fetch(apiUrl(path), options);
  } catch {
    throw Object.assign(new Error(ADMIN_UNAVAILABLE), { code: "ADMIN_UNAVAILABLE" });
  }
}

export default function AdminPage() {
  const [token, setToken] = useState(() => window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || "");
  const [stats, setStats] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const loadStats = async (sessionToken) => {
    setIsLoading(true);
    setError("");
    try {
      const response = await adminFetch("/api/admin/stats", {
        headers: { Accept: "application/json", Authorization: `Bearer ${sessionToken}` },
      });
      const data = await readResponse(response);
      setStats(data);
    } catch (loadError) {
      setError(loadError.message || "Admin data could not be loaded.");
      if (loadError.code === "ADMIN_AUTH_REQUIRED") {
        setStats(null);
        window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
        setToken("");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (token) void loadStats(token);
  }, [token]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    try {
      const response = await adminFetch("/api/admin/login", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await readResponse(response);
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, result.token);
      setPassword("");
      setToken(result.token);
    } catch (loginError) {
      setError(loginError.message || "Admin sign-in could not be completed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setToken("");
    setStats(null);
    setPassword("");
  };

  const handleExport = () => {
    const csv = createAdminCsv(stats);
    const blobUrl = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = `albero-admin-data-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(blobUrl);
  };

  return (
    <main className="admin-page">
      {!token ? (
        <div className="admin-login-card">
          <span className="admin-icon"><LockKeyhole size={22} /></span>
          <p className="eyebrow">Secure area</p>
          <h1>Admin login</h1>
          <p>Sign in with your separately configured administrator account.</p>
          <form className="auth-form" onSubmit={handleLogin}>
            <label className="field" htmlFor="admin-username">
              <span>Username</span>
              <input id="admin-username" className="auth-input" aria-describedby={error ? "admin-error" : undefined} autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
            </label>
            <label className="field" htmlFor="admin-password">
              <span>Password</span>
              <input id="admin-password" className="auth-input" aria-describedby={error ? "admin-error" : undefined} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </label>
            {error && <div id="admin-error" className="auth-error" role="alert">{error}</div>}
            <button className="primary-button auth-submit" type="submit" disabled={isLoading}>
              {isLoading ? "Signing in..." : "Sign in"} <LockKeyhole size={16} />
            </button>
          </form>
        </div>
      ) : (
        <div className="admin-content">
          <header className="admin-header">
            <div><p className="eyebrow">Albero Recruitment AI overview</p><h1>Admin dashboard</h1><p>Account activity and stored resume text size. Resume contents are not shown here.</p></div>
            <div className="admin-actions">
              {stats && <button className="secondary-button" type="button" onClick={handleExport}><Download size={16} /> Download Excel (CSV)</button>}
              <button className="secondary-button" type="button" onClick={() => void loadStats(token)} disabled={isLoading}><RefreshCw size={16} /> Refresh</button>
              <button className="secondary-button" type="button" onClick={handleLogout}><LogOut size={16} /> Sign out</button>
            </div>
          </header>
          {error && <div className="auth-error" role="alert">{error}</div>}
          {stats ? (
            <>
              <section className="admin-stat-grid" aria-label="Usage totals">
                <article className="admin-stat-card"><Users size={20} /><span>Total user accounts</span><strong>{stats.userCount.toLocaleString()}</strong></article>
                <article className="admin-stat-card"><RefreshCw size={20} /><span>Recorded sign-ins</span><strong>{stats.totalLogins.toLocaleString()}</strong></article>
                <article className="admin-stat-card"><LockKeyhole size={20} /><span>Resume text stored</span><strong>{formatBytes(stats.totalResumeBytes)}</strong></article>
              </section>
              <section className="admin-users">
                <div className="admin-users-heading"><div><h2>Recent user accounts</h2><p>Showing up to {stats.listedUserLimit} most recently active accounts.</p></div><span>{stats.users.length} shown</span></div>
                <div className="admin-table-scroll">
                  <table>
                    <thead><tr><th>Name</th><th>Email</th><th>Sign-ins</th><th>Resume</th><th>Resume text size</th><th>Last login</th></tr></thead>
                    <tbody>{stats.users.map((user) => (
                      <tr key={user.uid}>
                        <td>{user.name}</td><td>{user.email || "—"}</td><td>{user.loginCount.toLocaleString()}</td>
                        <td>{user.resumePresent ? "Saved" : "Not saved"}</td><td>{formatBytes(user.resumeBytes)}</td>
                        <td>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "—"}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                  {!stats.users.length && <p className="admin-empty">No user profiles have been recorded yet.</p>}
                </div>
              </section>
            </>
          ) : !error ? <p role="status">Loading admin data...</p> : null}
        </div>
      )}
    </main>
  );
}
