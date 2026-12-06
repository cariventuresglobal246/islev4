import React, { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { getCurrentAuthUser, getLiveAccessToken } from "./authToken";

const API_BASE =
  (import.meta.env.VITE_API_URL || import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "") ||
  window.location.origin;

function buildInitials(name, email) {
  const source = String(name || email || "U").trim();
  if (!source) return "U";

  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return parts
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("");
  }

  return source.slice(0, 2).toUpperCase();
}

function formatDate(value) {
  if (!value) return "Unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatProvider(value) {
  if (!value) return "Email";
  return String(value)
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();

  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const message =
      typeof data === "string"
        ? data
        : data?.error || data?.message || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

async function fetchCsrfToken(token) {
  const data = await fetchJson(`${API_BASE}/api/csrf-token`, {
    credentials: "include",
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : undefined,
  });

  return data?.csrfToken || "";
}

export default function Profile() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const fileInputRef = useRef(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [csrfToken, setCsrfToken] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState({ text: "", type: "" });

  useEffect(() => {
    if (!avatarMessage.text) return undefined;

    const timeoutId = window.setTimeout(() => {
      setAvatarMessage({ text: "", type: "" });
    }, 4000);

    return () => window.clearTimeout(timeoutId);
  }, [avatarMessage]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    let active = true;

    const load = async () => {
      try {
        setLoading(true);
        setError("");

        const token = await getLiveAccessToken();
        if (!token) {
          navigate("/login", { replace: true });
          return;
        }

        const authUser = (await getCurrentAuthUser()) || user;
        let nextCsrfToken = "";
        try {
          nextCsrfToken = await fetchCsrfToken(token);
        } catch (csrfError) {
          console.warn("CSRF token fetch failed:", csrfError);
        }

        let apiProfile = null;
        try {
          apiProfile = await fetchJson(`${API_BASE}/api/profile`, {
            credentials: "include",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
        } catch (err) {
          if (err?.status === 401) {
            navigate("/login", { replace: true });
            return;
          }
          if (err?.status !== 404) {
            throw err;
          }
        }

        const name =
          apiProfile?.name ||
          authUser?.user_metadata?.display_name ||
          authUser?.user_metadata?.full_name ||
          authUser?.user_metadata?.username ||
          authUser?.email?.split("@")?.[0] ||
          user?.email?.split("@")?.[0] ||
          "User";
        const email = apiProfile?.email || authUser?.email || user?.email || "";

        if (!active) return;

        setCsrfToken(nextCsrfToken);
        setProfile({
          id: apiProfile?.id || authUser?.id || user?.id || "",
          name,
          email,
          initials: apiProfile?.initials || buildInitials(name, email),
          avatarUrl:
            apiProfile?.avatarUrl ||
            authUser?.user_metadata?.avatar_url ||
            authUser?.user_metadata?.picture ||
            null,
          joinedAt: authUser?.created_at || user?.created_at || null,
          provider: authUser?.app_metadata?.provider || "email",
          username:
            authUser?.user_metadata?.username ||
            authUser?.user_metadata?.display_name ||
            apiProfile?.name ||
            null,
        });
      } catch (err) {
        console.error("Profile load failed:", err);
        if (active) {
          setError(err.message || "Failed to load profile.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [authLoading, user, navigate]);

  const handleAvatarPickerOpen = () => {
    if (avatarUploading) return;
    fileInputRef.current?.click();
  };

  const handleAvatarSelection = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    const allowedTypes = new Set(["image/jpeg", "image/jpg", "image/png"]);
    if (!allowedTypes.has(file.type)) {
      setAvatarMessage({
        text: "Please choose a JPG or PNG image.",
        type: "error",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarMessage({
        text: "Profile photos must be 5MB or smaller.",
        type: "error",
      });
      return;
    }

    try {
      setAvatarUploading(true);
      setAvatarMessage({ text: "", type: "" });

      const token = await getLiveAccessToken();
      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      const nextCsrfToken = csrfToken || (await fetchCsrfToken(token));
      if (nextCsrfToken !== csrfToken) {
        setCsrfToken(nextCsrfToken);
      }

      const formData = new FormData();
      formData.append("file", file);

      const data = await fetchJson(`${API_BASE}/api/profile/avatar`, {
        method: "POST",
        credentials: "include",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": nextCsrfToken,
        },
        body: formData,
      });

      setProfile((currentProfile) =>
        currentProfile
          ? {
              ...currentProfile,
              avatarUrl: data?.avatarUrl || currentProfile.avatarUrl,
            }
          : currentProfile
      );
      setAvatarMessage({
        text: "Profile photo updated.",
        type: "success",
      });
    } catch (err) {
      console.error("Avatar upload failed:", err);

      if (err?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setAvatarMessage({
        text: err.message || "Failed to upload profile photo.",
        type: "error",
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="profile-page">
        <div className="profile-loading-card">Loading profile...</div>
        <style>{styles}</style>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <div className="profile-shell">
        <div className="profile-topbar">
          <Link to="/chat" className="profile-top-link">
            Back to Chat
          </Link>
          <div className="profile-top-actions">
            <Link to="/saved-chats" className="profile-chip">
              Saved Chats
            </Link>
            <Link to="/settings?scrollTo=profile" className="profile-chip">
              Settings
            </Link>
          </div>
        </div>

        <section className="profile-hero">
          <div className="profile-avatar-wrap">
            {profile?.avatarUrl ? (
              <img src={profile.avatarUrl} alt={profile.name} className="profile-avatar-image" />
            ) : (
              <div className="profile-avatar-fallback">{profile?.initials || "U"}</div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg"
              className="profile-avatar-input"
              onChange={handleAvatarSelection}
            />
            <button
              type="button"
              className="profile-avatar-button"
              onClick={handleAvatarPickerOpen}
              disabled={avatarUploading}
              aria-label={avatarUploading ? "Uploading profile photo" : "Upload profile photo"}
              title={avatarUploading ? "Uploading profile photo" : "Upload profile photo"}
            >
              <Camera size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <div className="profile-avatar-help">PNG or JPG, up to 5MB.</div>
            {avatarMessage.text ? (
              <div
                className={`profile-avatar-message ${
                  avatarMessage.type === "success" ? "is-success" : "is-error"
                }`}
              >
                {avatarMessage.text}
              </div>
            ) : null}
          </div>

          <div className="profile-hero-copy">
            <div className="profile-eyebrow">Account Profile</div>
            <h1>{profile?.name || "User"}</h1>
            <p>{profile?.email || "No email available"}</p>
            <div className="profile-pill-row">
              <span className="profile-pill">Provider: {formatProvider(profile?.provider)}</span>
              <span className="profile-pill">Member since: {formatDate(profile?.joinedAt)}</span>
            </div>
          </div>
        </section>

        {error ? <div className="profile-error">{error}</div> : null}

        <div className="profile-grid">
          <section className="profile-card">
            <h2>Account Snapshot</h2>
            <div className="profile-detail-list">
              <div className="profile-detail-item">
                <span className="profile-detail-label">Display Name</span>
                <span className="profile-detail-value">{profile?.name || "Unavailable"}</span>
              </div>
              <div className="profile-detail-item">
                <span className="profile-detail-label">Username</span>
                <span className="profile-detail-value">{profile?.username || "Unavailable"}</span>
              </div>
              <div className="profile-detail-item">
                <span className="profile-detail-label">Email</span>
                <span className="profile-detail-value">{profile?.email || "Unavailable"}</span>
              </div>
              <div className="profile-detail-item">
                <span className="profile-detail-label">User ID</span>
                <span className="profile-detail-value profile-id">{profile?.id || "Unavailable"}</span>
              </div>
            </div>
          </section>

          <section className="profile-card">
            <h2>Quick Actions</h2>
            <p className="profile-card-copy">
              This page now pulls from your active Supabase session and the server profile endpoint. Use the actions below
              to keep moving without falling back to the broken legacy route.
            </p>
            <div className="profile-action-stack">
              <Link to="/saved-chats" className="profile-action-primary">
                Open Saved Chats
              </Link>
              <Link to="/settings?scrollTo=profile" className="profile-action-secondary">
                Open Profile Settings
              </Link>
              <button type="button" className="profile-action-secondary" onClick={() => navigate("/chat")}>
                Return to Baje
              </button>
            </div>
          </section>
        </div>
      </div>

      <style>{styles}</style>
    </div>
  );
}

const styles = `
  body {
    margin: 0;
    background: #eef4ff;
    font-family: Georgia, "Times New Roman", serif;
  }

  .profile-page {
    min-height: 100vh;
    background:
      radial-gradient(circle at top left, rgba(14, 116, 144, 0.18), transparent 30%),
      radial-gradient(circle at top right, rgba(194, 65, 12, 0.18), transparent 28%),
      linear-gradient(180deg, #f7efe5 0%, #eef4ff 100%);
    color: #1f2937;
    padding: 24px 16px 40px;
  }

  .profile-shell,
  .profile-loading-card {
    width: min(980px, 100%);
    margin: 0 auto;
  }

  .profile-loading-card {
    border-radius: 28px;
    padding: 42px 28px;
    background: rgba(255, 255, 255, 0.82);
    border: 1px solid rgba(148, 163, 184, 0.2);
    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.12);
    text-align: center;
    font-size: 1.05rem;
  }

  .profile-topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
  }

  .profile-top-link,
  .profile-chip,
  .profile-action-primary,
  .profile-action-secondary {
    text-decoration: none;
    transition: transform 160ms ease, box-shadow 160ms ease, background 160ms ease;
  }

  .profile-top-link,
  .profile-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 10px 14px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.76);
    border: 1px solid rgba(148, 163, 184, 0.25);
    color: #1f2937;
    font-weight: 700;
  }

  .profile-top-actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }

  .profile-hero {
    display: grid;
    grid-template-columns: 180px minmax(0, 1fr);
    gap: 24px;
    align-items: center;
    padding: 28px;
    border-radius: 34px;
    background:
      linear-gradient(135deg, rgba(255, 255, 255, 0.9), rgba(246, 249, 255, 0.72)),
      linear-gradient(135deg, rgba(14, 116, 144, 0.1), transparent 55%);
    border: 1px solid rgba(148, 163, 184, 0.22);
    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.12);
  }

  .profile-avatar-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  .profile-avatar-image,
  .profile-avatar-fallback {
    width: 160px;
    height: 160px;
    border-radius: 32px;
  }

  .profile-avatar-image {
    object-fit: cover;
    box-shadow: 0 18px 34px rgba(15, 23, 42, 0.16);
  }

  .profile-avatar-fallback {
    display: grid;
    place-items: center;
    background: linear-gradient(135deg, #0f766e, #1d4ed8);
    color: white;
    font-size: 3.1rem;
    font-weight: 800;
    box-shadow: 0 18px 34px rgba(15, 23, 42, 0.18);
  }

  .profile-avatar-input {
    display: none;
  }

  .profile-avatar-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    min-height: 44px;
    padding: 12px;
    border-radius: 16px;
    border: 1px solid transparent;
    background: linear-gradient(135deg, #0f766e, #2563eb);
    color: white;
    font: inherit;
    font-weight: 800;
    cursor: pointer;
    transition: transform 160ms ease, box-shadow 160ms ease, opacity 160ms ease;
    box-shadow: 0 16px 30px rgba(37, 99, 235, 0.18);
  }

  .profile-avatar-button:disabled {
    opacity: 0.72;
    cursor: wait;
  }

  .profile-avatar-help {
    font-size: 0.92rem;
    color: #64748b;
    text-align: center;
  }

  .profile-avatar-message {
    width: min(100%, 220px);
    padding: 10px 12px;
    border-radius: 14px;
    font-size: 0.92rem;
    font-weight: 700;
    text-align: center;
  }

  .profile-avatar-message.is-success {
    background: rgba(220, 252, 231, 0.95);
    border: 1px solid rgba(34, 197, 94, 0.22);
    color: #166534;
  }

  .profile-avatar-message.is-error {
    background: rgba(254, 226, 226, 0.95);
    border: 1px solid rgba(248, 113, 113, 0.28);
    color: #991b1b;
  }

  .profile-eyebrow {
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #0f766e;
  }

  .profile-hero-copy h1 {
    margin: 10px 0 8px;
    font-size: clamp(2.1rem, 4vw, 3.4rem);
    line-height: 0.98;
  }

  .profile-hero-copy p {
    margin: 0;
    font-size: 1.05rem;
    color: #475569;
  }

  .profile-pill-row {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 18px;
  }

  .profile-pill {
    padding: 10px 14px;
    border-radius: 999px;
    background: #f8fafc;
    border: 1px solid rgba(148, 163, 184, 0.22);
    font-weight: 700;
  }

  .profile-error {
    margin-top: 18px;
    padding: 14px 16px;
    border-radius: 18px;
    background: rgba(254, 226, 226, 0.9);
    border: 1px solid rgba(248, 113, 113, 0.35);
    color: #991b1b;
  }

  .profile-grid {
    margin-top: 20px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }

  .profile-card {
    padding: 24px;
    border-radius: 28px;
    background: rgba(255, 255, 255, 0.82);
    border: 1px solid rgba(148, 163, 184, 0.2);
    box-shadow: 0 18px 40px rgba(15, 23, 42, 0.08);
  }

  .profile-card h2 {
    margin: 0 0 14px;
    font-size: 1.55rem;
  }

  .profile-card-copy {
    margin: 0 0 18px;
    color: #475569;
    line-height: 1.6;
  }

  .profile-detail-list {
    display: grid;
    gap: 14px;
  }

  .profile-detail-item {
    display: grid;
    gap: 6px;
    padding: 14px 16px;
    border-radius: 18px;
    background: #f8fafc;
    border: 1px solid rgba(148, 163, 184, 0.14);
  }

  .profile-detail-label {
    font-size: 0.78rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: #64748b;
  }

  .profile-detail-value {
    font-size: 1rem;
    font-weight: 700;
    color: #0f172a;
    word-break: break-word;
  }

  .profile-id {
    font-family: "Consolas", "Courier New", monospace;
    font-size: 0.9rem;
  }

  .profile-action-stack {
    display: grid;
    gap: 12px;
  }

  .profile-action-primary,
  .profile-action-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 18px;
    padding: 14px 16px;
    font-weight: 800;
    border: 1px solid transparent;
    cursor: pointer;
    font: inherit;
  }

  .profile-action-primary {
    background: linear-gradient(135deg, #0f766e, #2563eb);
    color: white;
    box-shadow: 0 16px 30px rgba(37, 99, 235, 0.18);
  }

  .profile-action-secondary {
    background: #ffffff;
    color: #1f2937;
    border-color: rgba(148, 163, 184, 0.22);
  }

  .profile-top-link:hover,
  .profile-chip:hover,
  .profile-avatar-button:hover,
  .profile-action-primary:hover,
  .profile-action-secondary:hover {
    transform: translateY(-1px);
    box-shadow: 0 12px 26px rgba(15, 23, 42, 0.1);
  }

  @media (max-width: 820px) {
    .profile-hero,
    .profile-grid {
      grid-template-columns: 1fr;
    }

    .profile-avatar-wrap {
      align-items: flex-start;
    }
  }

  @media (max-width: 620px) {
    .profile-page {
      padding: 18px 12px 30px;
    }

    .profile-topbar {
      flex-direction: column;
      align-items: stretch;
    }

    .profile-top-actions {
      width: 100%;
    }

    .profile-top-link,
    .profile-chip {
      flex: 1 1 0;
    }

    .profile-hero,
    .profile-card {
      padding: 20px;
    }

    .profile-avatar-image,
    .profile-avatar-fallback {
      width: 120px;
      height: 120px;
    }
  }
`;
