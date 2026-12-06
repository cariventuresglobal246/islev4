import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "./lib/supabaseClient";
import AuthPageLayout, { AuthField, AuthMessage } from "./AuthPageLayout";

const ResetPassword = () => {
  const { t } = useTranslation();
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState(null);
  const [messageTone, setMessageTone] = useState("info");
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSessionValid, setIsSessionValid] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setIsSessionValid(true);
        setMessageTone("info");
        setMessage("Verified. Please enter your new password.");
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      console.log("Auth Event:", event);
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
        setIsSessionValid(true);
        setMessageTone("info");
        setMessage("Verified. Please enter your new password.");
      }
    });

    return () => {
      if (authListener && authListener.subscription) {
        authListener.subscription.unsubscribe();
      }
    };
  }, []);

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setIsLoading(true);

    if (!isSessionValid) {
      setError("Session missing or expired. Please request a new password reset link.");
      setIsLoading(false);
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      setIsLoading(false);
      return;
    }

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      setMessageTone("success");
      setMessage("Password updated successfully. Redirecting to login...");

      await supabase.auth.signOut();
      setTimeout(() => navigate("/login"), 2000);
    } catch (updateErr) {
      setError(updateErr.message || "Failed to update password.");
      console.error("Password update error:", updateErr);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthPageLayout
      compact
      title={t("Set a new password")}
      subtitle={t("Finish the recovery flow with a fresh password and head right back into Isle.")}
      formEyebrow={t("Secure reset")}
      formTitle={t("Reset Password")}
      formSubtitle={t("Use a password with at least 8 characters once your recovery session is verified.")}
      highlights={[
        t("Your reset link validates this session before any password update happens."),
        t("The same account styling keeps the recovery flow aligned with the rest of Isle."),
        t("Once saved, you'll be redirected back to login with the old session cleared."),
      ]}
      footer={
        <div className="auth-linkRow">
          <span>{t("Need a fresh recovery email?")}</span>
          <Link to="/forgot-password" className="auth-link">
            {t("Request Another Link")}
          </Link>
        </div>
      }
    >
      <form className="auth-form" onSubmit={handlePasswordUpdate}>
        <AuthField label={t("New Password")} htmlFor="newPassword" hint={t("Use at least 8 characters.")}>
          <input
            className="auth-input"
            type="password"
            id="newPassword"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            disabled={isLoading}
            autoComplete="new-password"
            placeholder={t("Enter your new password")}
          />
        </AuthField>

        {error ? <AuthMessage tone="error">{error}</AuthMessage> : null}
        {message ? <AuthMessage tone={messageTone}>{message}</AuthMessage> : null}
        {!error && !message && !isSessionValid ? (
          <AuthMessage tone="info">
            {t("Open the password reset link from your email to verify this session. If it has expired, request a new one.")}
          </AuthMessage>
        ) : null}

        <button type="submit" className="auth-button" disabled={isLoading || !isSessionValid}>
          {isLoading ? t("Updating...") : isSessionValid ? t("Update Password") : t("Waiting for Verification")}
        </button>
      </form>
    </AuthPageLayout>
  );
};

export default ResetPassword;
