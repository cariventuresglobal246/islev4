import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "./lib/supabaseClient";
import AuthPageLayout, { AuthField, AuthMessage } from "./AuthPageLayout";
import { clearEntityBrowserAuthSession } from "./authIsolation";

const Login = () => {
  const { t } = useTranslation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await clearEntityBrowserAuthSession();

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: username.trim().toLowerCase(),
        password,
      });

      if (authError || !authData?.user || !authData?.session) {
        throw authError || new Error(t("Invalid email or password"));
      }

      const accountType = String(
        authData.user.user_metadata?.account_type ||
          authData.user.app_metadata?.account_type ||
          ""
      ).trim().toLowerCase();

      if (accountType === "entity") {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error(t("This account belongs to the entities portal. Please use the entity login."));
      }

      const { access_token, refresh_token } = authData.session;

      const { data: profileData } = await supabase
        .from("profiles")
        .select("id, email, username, is_first_time_user")
        .eq("id", authData.user.id)
        .maybeSingle();

      localStorage.setItem("access_token", access_token);
      const resolvedUser = {
        id: authData.user.id,
        email: profileData?.email || authData.user.email || null,
        username:
          profileData?.username ||
          authData.user.user_metadata?.username ||
          authData.user.email?.split("@")[0] ||
          null,
        isFirstTimeUser: Boolean(profileData?.is_first_time_user),
      };

      localStorage.setItem("user", JSON.stringify(resolvedUser));
      window.location.href = "/chat";
    } catch (err) {
      console.error("Login error:", err);
      const msg = err.response?.data?.message || err.message || t("Login failed. Please try again.");
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthPageLayout
      title={t("Welcome back")}
      subtitle={t("Pick up your saved chats, trip planning, and account settings right where you left them.")}
      formEyebrow={t("User account")}
      formTitle={t("Login")}
      formSubtitle={t("Enter the email and password linked to your Isle profile.")}
      highlights={[
        t("Saved chats, preferences, and itinerary work stay connected to your account."),
        t("The same Isle theme carries through the account flow for a seamless feel."),
        t("Need help getting back in? Password recovery is only a step away."),
      ]}
      footer={
        <>
          <div className="auth-linkRow">
            <span>{t("Don't have an account?")}</span>
            <Link to="/signup" className="auth-link">
              {t("Sign Up")}
            </Link>
          </div>
          <div className="auth-linkRow">
            <span>{t("Forgot your password?")}</span>
            <Link to="/forgot-password" className="auth-link">
              {t("Reset Password")}
            </Link>
          </div>
        </>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <AuthField label={t("Email")} htmlFor="username">
          <input
            className="auth-input"
            type="email"
            id="username"
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            disabled={isLoading}
            autoComplete="email"
            placeholder={t("you@example.com")}
          />
        </AuthField>

        <AuthField label={t("Password")} htmlFor="password">
          <input
            className="auth-input"
            type="password"
            id="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isLoading}
            autoComplete="current-password"
            placeholder={t("Enter your password")}
          />
        </AuthField>

        {error ? <AuthMessage tone="error">{error}</AuthMessage> : null}

        <button type="submit" className="auth-button" disabled={isLoading}>
          {isLoading ? t("Logging in...") : t("Login")}
        </button>
      </form>
    </AuthPageLayout>
  );
};

export default Login;
