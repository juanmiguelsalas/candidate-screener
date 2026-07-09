import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: "admin" | "recruiter";
  created_at: string;
}

interface Props {
  onClose: () => void;
}

export default function UserManagementModal({ onClose }: Props) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "recruiter">("recruiter");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoadingUsers(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setUsers(data as UserProfile[]);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim()) {
      setCreateError("All fields are required.");
      return;
    }
    if (password.length < 6) {
      setCreateError("Password must be at least 6 characters.");
      return;
    }

    setCreating(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      const { data, error } = await supabase.functions.invoke("admin-create-user", {
        body: { name: name.trim(), email: email.trim(), password, role },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setCreateSuccess(`User "${name}" created successfully!`);
      setName("");
      setEmail("");
      setPassword("");
      setRole("recruiter");
      
      // Refresh user list
      await fetchUsers();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Failed to create user");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="compare-modal-backdrop" onClick={onClose}>
      <div className="compare-modal-card" style={{ maxWidth: "800px" }} onClick={(e) => e.stopPropagation()}>
        <div className="compare-modal-header">
          <h2>User Management (Admin)</h2>
          <button className="compare-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="compare-modal-body" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem", padding: "1.5rem" }}>
          {/* User List */}
          <div>
            <h3 style={{ marginBottom: "1rem", fontSize: "1.1rem" }}>Existing Users</h3>
            {loadingUsers ? (
              <p>Loading users…</p>
            ) : loadError ? (
              <p className="form-error">{loadError}</p>
            ) : (
              <div style={{ maxHeight: "350px", overflowY: "auto", border: "1px solid var(--border-color)", borderRadius: "6px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                  <thead>
                    <tr style={{ background: "var(--bg-card-hover)", borderBottom: "1px solid var(--border-color)" }}>
                      <th style={{ padding: "8px", textAlign: "left" }}>Name</th>
                      <th style={{ padding: "8px", textAlign: "left" }}>Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} style={{ borderBottom: "1px solid var(--border-color)" }}>
                        <td style={{ padding: "8px" }}>
                          <div style={{ fontWeight: "bold" }}>{u.name}</div>
                          <div style={{ fontSize: "0.75rem", opacity: 0.6 }}>{u.email}</div>
                        </td>
                        <td style={{ padding: "8px" }}>
                          <span className={`tag ${u.role === "admin" ? "tag--selected" : "tag--pending"}`}>
                            {u.role}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Create User Form */}
          <div>
            <h3 style={{ marginBottom: "1rem", fontSize: "1.1rem" }}>Create New User</h3>
            <form onSubmit={handleCreateUser} className="auth-form" style={{ padding: 0, background: "none", border: "none", boxShadow: "none" }}>
              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label>Display Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--border-color)", background: "var(--bg-input)" }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label>Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. john@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--border-color)", background: "var(--bg-input)" }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label>Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--border-color)", background: "var(--bg-input)" }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "16px" }}>
                <label>System Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as "admin" | "recruiter")}
                  style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid var(--border-color)", background: "var(--bg-input)", color: "var(--text-color)" }}
                >
                  <option value="recruiter">Recruiter (Manage job openings & candidates)</option>
                  <option value="admin">Administrator (Full Access & User Management)</option>
                </select>
              </div>

              {createError && <p className="auth-error" style={{ marginBottom: "12px" }}>{createError}</p>}
              {createSuccess && <p style={{ color: "var(--color-success, #10b981)", fontSize: "0.85rem", marginBottom: "12px" }}>{createSuccess}</p>}

              <button type="submit" className="btn btn-primary btn-full" disabled={creating}>
                {creating ? "Creating User…" : "Create User"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
