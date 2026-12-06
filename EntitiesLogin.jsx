import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { entitySupabase } from "./lib/entitySupabaseClient";
import isleImage from "./brandAssets";
import { clearEntitySession, setEntitySession } from "./entitySession";
import { clearUserBrowserAuthSession } from "./authIsolation";
import { isUserAccount } from "./authAccountType";
import {
  findEntityProfileForAuthUser,
  normalizeBusinessEmail,
  normalizeEntityIdentity,
} from "./entityProfileAuth";

const T = {
  bg: "var(--theme-bg, #07111f)",
  surface: "var(--theme-surface, rgba(15, 23, 42, 0.9))",
  surfaceStrong: "var(--theme-surface-strong, rgba(30, 41, 59, 0.95))",
  text: "var(--theme-text, #f8fafc)",
  textMuted: "var(--theme-text-muted, #94a3b8)",
  border: "var(--theme-border, rgba(148, 163, 184, 0.22))",
  accent: "var(--theme-accent, #38bdf8)",
  accentSoft: "var(--theme-accent-soft, rgba(56, 189, 248, 0.16))",
  shadow: "var(--theme-shadow, 0 22px 50px rgba(2, 6, 23, 0.35))",
};

export default function EntitiesLogin() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const shellStyle = useMemo(
    () => ({
      minHeight: "100dvh",
      width: "100%",
      background: `radial-gradient(circle at top, ${T.accentSoft}, transparent 30%), ${T.bg}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "24px",
      color: T.text,
      fontFamily: "var(--theme-font-body, Inter, system-ui, sans-serif)",
    }),
    []
  );

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      await clearUserBrowserAuthSession();

      const businessEmail = normalizeBusinessEmail(formData.email);
      const { data: authData, error: authError } = await entitySupabase.auth.signInWithPassword({
        email: businessEmail,
        password: formData.password,
      });

      if (authError) throw authError;
      if (isUserAccount(authData?.user)) {
        await entitySupabase.auth.signOut({ scope: "local" });
        clearEntitySession();
        throw new Error("This account belongs to the regular user app. Please use the regular login.");
      }
      if (!authData?.user) throw new Error("Unable to sign in.");
      if (!authData.session?.access_token) {
        throw new Error("Sign-in succeeded, but no session token was returned.");
      }

      const { profile } = await findEntityProfileForAuthUser(authData.user);

      if (!profile) {
        await entitySupabase.auth.signOut();
        clearEntitySession();
        throw new Error("This authenticated account is not linked to an entity profile.");
      }

      const entityIdentity = normalizeEntityIdentity(profile, authData.user);
      setEntitySession(entityIdentity);

      navigate("/entities", { replace: true });
    } catch (err) {
      console.error("Entity login failed:", err);
      setError(err.message || "Unable to sign in.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={shellStyle}>
      <div style={styles.card}>
        <div style={styles.brandBlock}>
          <img src={isleImage} alt="Isle" style={styles.logo} />
          <div>
            <div style={styles.eyebrow}>Entities Portal</div>
            <h1 style={styles.title}>Entity Login</h1>
            <p style={styles.subtitle}>
              Sign in with your registered business email and password to manage your entity dashboard.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          <label style={styles.label} htmlFor="email">
            Company Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            required
            disabled={isLoading}
            style={styles.input}
            placeholder="reservations@company.com"
          />

          <label style={styles.label} htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            value={formData.password}
            onChange={handleChange}
            required
            disabled={isLoading}
            style={styles.input}
            placeholder="Enter your password"
          />

          {error ? <div style={styles.error}>{error}</div> : null}

          <button type="submit" style={styles.primaryButton} disabled={isLoading}>
            {isLoading ? "Signing In..." : "Sign In to Entities"}
          </button>
        </form>

        <div style={styles.footer}>
          <span style={styles.footerText}>Need an entity account?</span>
          <Link to="/entities-signup" style={styles.link}>
            Create one
          </Link>
        </div>
        <div style={styles.footer}>
          <span style={styles.footerText}>General user account?</span>
          <Link to="/login" style={styles.link}>
            Go to user login
          </Link>
        </div>
      </div>
    </div>
  );
}

const styles = {
  card: {
    width: "min(100%, 560px)",
    borderRadius: 28,
    border: `1px solid ${T.border}`,
    background: T.surface,
    boxShadow: T.shadow,
    padding: "32px",
    backdropFilter: "blur(16px)",
  },
  brandBlock: {
    display: "grid",
    gridTemplateColumns: "88px 1fr",
    gap: "20px",
    alignItems: "center",
    marginBottom: "28px",
  },
  logo: {
    width: 88,
    height: 88,
    objectFit: "contain",
    borderRadius: 20,
    background: T.surfaceStrong,
    padding: 10,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    color: T.accent,
    marginBottom: 6,
  },
  title: {
    margin: 0,
    fontSize: "clamp(1.9rem, 4vw, 2.6rem)",
    lineHeight: 1,
  },
  subtitle: {
    margin: "10px 0 0",
    color: T.textMuted,
    lineHeight: 1.6,
  },
  form: {
    display: "grid",
    gap: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: 700,
    color: T.text,
  },
  input: {
    width: "100%",
    borderRadius: 16,
    border: `1px solid ${T.border}`,
    background: T.surfaceStrong,
    color: T.text,
    padding: "14px 16px",
    fontSize: 15,
    outline: "none",
  },
  primaryButton: {
    marginTop: 10,
    border: `1px solid ${T.accent}`,
    background: T.accent,
    color: "#06131f",
    borderRadius: 16,
    padding: "14px 18px",
    fontSize: 15,
    fontWeight: 800,
    cursor: "pointer",
  },
  error: {
    borderRadius: 14,
    border: "1px solid rgba(248, 113, 113, 0.35)",
    background: "rgba(127, 29, 29, 0.18)",
    color: "#fecaca",
    padding: "12px 14px",
    fontSize: 14,
  },
  footer: {
    display: "flex",
    gap: 8,
    justifyContent: "center",
    flexWrap: "wrap",
    marginTop: 18,
  },
  footerText: {
    color: T.textMuted,
  },
  link: {
    color: T.accent,
    textDecoration: "none",
    fontWeight: 700,
  },
};
