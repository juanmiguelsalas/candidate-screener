import React, { useEffect, useState } from "react";
import { supabase, type Session } from "../lib/supabase";
import { useLanguage } from "../context/LanguageContext";
import SettingsModal, { SettingsViewMode } from "./SettingsModal";

enum AdminTab {
  USERS = "users",
  SETTINGS = "settings",
}

interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: "admin" | "recruiter";
  created_at: string;
}

interface Props {
  session: Session | null;
  onClose: () => void;
}

export default function UserManagementModal({ session, onClose }: Props) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<AdminTab>(AdminTab.USERS);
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
  const [purging, setPurging] = useState(false);
  const [purgeStatus, setPurgeStatus] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);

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
      setLoadError(err instanceof Error ? err.message : t("failedLoadUsers"));
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleStartEdit = (user: UserProfile) => {
    setEditingUser(user);
    setName(user.name);
    setEmail(user.email);
    setPassword("");
    setRole(user.role);
    setCreateError(null);
    setCreateSuccess(null);
  };

  const handleCancelEdit = () => {
    setEditingUser(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("recruiter");
    setCreateError(null);
    setCreateSuccess(null);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setCreateError(t("userFieldsRequired"));
      return;
    }
    if (!editingUser && !password.trim()) {
      setCreateError(t("userPasswordRequired"));
      return;
    }
    if (password.trim() && password.length < 6) {
      setCreateError(t("passwordMinLength"));
      return;
    }

    setCreating(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      if (editingUser) {
        // Update existing user
        const { data, error } = await supabase.functions.invoke("admin-update-user", {
          body: {
            userId: editingUser.id,
            name: name.trim(),
            email: email.trim(),
            password: password.trim() || undefined,
            role,
          },
        });

        if (error) throw error;
        if (data?.error) throw new Error(data.error);

        setCreateSuccess(t("userUpdatedSuccess", { name }));
        setEditingUser(null);
      } else {
        // Create new user
        const { data, error } = await supabase.functions.invoke("admin-create-user", {
          body: { name: name.trim(), email: email.trim(), password, role },
        });

        if (error) throw error;
        if (data?.error) throw new Error(data.error);

        setCreateSuccess(t("userCreatedSuccess", { name }));
      }

      setName("");
      setEmail("");
      setPassword("");
      setRole("recruiter");
      
      // Refresh user list
      await fetchUsers();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : t("failedSaveUser"));
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleRunRetentionPurge = async () => {
    if (!window.confirm("Delete all candidate records and S3 PDFs older than 6 months?")) {
      return;
    }
    try {
      setPurging(true);
      setPurgeStatus(null);
      const res = await fetch("/api/cron/purge-expired", { method: "POST" });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `Cleanup failed (HTTP ${res.status})`);
      }
      const json = (await res.json()) as {
        deletedDocs?: number;
        deletedS3Objects?: number;
        error?: string;
      };
      setPurgeStatus(
        `Cleanup complete: removed ${json.deletedDocs ?? 0} expired candidate(s) and ${json.deletedS3Objects ?? 0} S3 file(s).`
      );
    } catch (err: unknown) {
      setPurgeStatus(err instanceof Error ? err.message : "Cleanup failed");
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="compare-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="compare-modal"
        style={{ maxWidth: "800px", height: "auto", maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="compare-header">
          <h2>{t("adminSectionTitle")}</h2>
          <button type="button" className="compare-close" onClick={onClose} aria-label={t("closeBtn")}>✕</button>
        </div>

        <div style={{ display: "flex", gap: "8px", padding: "12px 24px 0", borderBottom: "1px solid var(--border)" }}>
          <button
            type="button"
            id="admin-tab-users"
            className={`btn btn-sm ${activeTab === AdminTab.USERS ? "btn-primary" : "btn-ghost"}`}
            style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
            onClick={() => setActiveTab(AdminTab.USERS)}
          >
            👥 {t("manageUsers")}
          </button>
          <button
            type="button"
            id="admin-tab-settings"
            className={`btn btn-sm ${activeTab === AdminTab.SETTINGS ? "btn-primary" : "btn-ghost"}`}
            style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
            onClick={() => setActiveTab(AdminTab.SETTINGS)}
          >
            ⚙️ {t("settingsBtnText")}
          </button>
        </div>

        {activeTab === AdminTab.SETTINGS ? (
          <SettingsModal session={session} onClose={onClose} mode={SettingsViewMode.EMBEDDED} />
        ) : (
          <>
        <div className="user-mgmt-body">
          {/* User List */}
          <div>
            <h3 style={{ marginBottom: "1rem", fontSize: "1.1rem" }}>{t("existingUsers")}</h3>
            {loadingUsers ? (
              <p>{t("searching")}…</p>
            ) : loadError ? (
              <p className="form-error">{loadError}</p>
            ) : (
              <div style={{ maxHeight: "350px", overflowY: "auto", overflowX: "auto", border: "1px solid var(--border)", borderRadius: "6px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                  <thead>
                    <tr style={{ background: "var(--card-hover)", borderBottom: "1px solid var(--border)" }}>
                      <th style={{ padding: "8px", textAlign: "left" }}>{t("displayNameLabel")}</th>
                      <th style={{ padding: "8px", textAlign: "left" }}>{t("roleHeader")}</th>
                      <th style={{ padding: "8px", textAlign: "right" }}>{t("actionsHeader")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "8px" }}>
                          <div style={{ fontWeight: "bold" }}>{u.name}</div>
                          <div style={{ fontSize: "0.75rem", opacity: 0.6 }}>{u.email}</div>
                        </td>
                        <td style={{ padding: "8px" }}>
                          <span className={`tag ${u.role === "admin" ? "tag--selected" : "tag--pending"}`}>
                            {u.role}
                          </span>
                        </td>
                        <td style={{ padding: "8px", textAlign: "right" }}>
                          <button
                            onClick={() => handleStartEdit(u)}
                            className="btn btn-ghost btn-sm"
                            style={{ padding: "4px 8px", fontSize: "0.75rem" }}
                          >
                            {t("editBtn")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* User Form */}
          <div>
            <h3 style={{ marginBottom: "1rem", fontSize: "1.1rem" }}>
              {editingUser ? t("editUserTitle", { name: editingUser.name }) : t("createUserTitle")}
            </h3>
            <form onSubmit={handleCreateUser} className="auth-form" style={{ padding: 0, background: "none", border: "none", boxShadow: "none" }}>
              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label>{t("displayNameLabel")}</label>
                <input
                  type="text"
                  required
                  placeholder={t("namePlaceholder")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label>{t("emailAddress")}</label>
                <input
                  type="email"
                  required
                  placeholder={t("emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label>{t("password")} {editingUser && <span style={{ opacity: 0.6, fontWeight: "normal", fontSize: "0.85rem" }}>({t("passwordPlaceholder")})</span>}</label>
                <input
                  type="password"
                  required={!editingUser}
                  placeholder={editingUser ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : t("passwordAtLeast6")}
                  minLength={password.trim() ? 6 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "16px" }}>
                <label>{t("systemRoleLabel")}</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as "admin" | "recruiter")}
                >
                  <option value="recruiter">{t("recruiterRoleDesc")}</option>
                  <option value="admin">{t("adminRoleDesc")}</option>
                </select>
              </div>

              {createError && <p className="auth-error" style={{ marginBottom: "12px" }}>{createError}</p>}
              {createSuccess && <p style={{ color: "var(--success)", fontSize: "0.85rem", marginBottom: "12px" }}>{createSuccess}</p>}

              <button type="submit" className="btn btn-primary btn-full" disabled={creating}>
                {creating ? (editingUser ? t("savingChanges") : t("creatingUserProgress")) : (editingUser ? t("saveChangesBtn") : t("createUserTitle"))}
              </button>

              {editingUser && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="btn btn-ghost btn-full"
                  style={{ marginTop: "8px" }}
                  disabled={creating}
                >
                  {t("cancelEditBtn")}
                </button>
              )}
            </form>
          </div>
        </div>

        <div style={{ padding: "16px 24px", borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <strong style={{ fontSize: "0.9rem" }}>GDPR 6-Month Retention Cleanup</strong>
            <p style={{ margin: "2px 0 0", fontSize: "0.8rem", color: "var(--text-muted)" }}>
              {purgeStatus || "Deletes candidate records and S3 PDFs older than 6 months."}
            </p>
          </div>
          <button
            type="button"
            id="run-retention-purge-btn"
            className="btn btn-ghost btn-sm"
            style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
            onClick={handleRunRetentionPurge}
            disabled={purging}
          >
            {purging ? "Running..." : "Run 6-Month Cleanup Now"}
          </button>
        </div>
          </>
        )}
      </div>
    </div>
  );
}

