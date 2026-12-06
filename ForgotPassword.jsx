import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "./lib/supabaseClient";
import AuthPageLayout, { AuthField, AuthMessage } from "./AuthPageLayout";

const ForgotPassword = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setIsLoading(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (resetError) {
        throw resetError;
      }

      setMessage(t("Password reset email sent. Check your inbox for the secure link."));
    } catch (resetErr) {
      setError(resetErr.message || t("Failed to send password reset email."));
      console.error("Password reset error:", resetErr);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthPageLayout
      compact
      title={t("Recover your password")}
      subtitle={t("Send yourself a secure recovery link and come back in through the same Isle account flow.")}
      formEyebrow={t("Password help")}
      formTitle={t("Forgot Password")}
      formSubtitle={t("We'll email a reset link to the address connected to your account.")}
      highlights={[
        t("Recovery happens through the same themed experience as the rest of Isle."),
        t("The reset link takes you straight to a secure password update screen."),
        t("If you remember your details, you can jump back to login anytime."),
      ]}
      footer={
        <div className="auth-linkRow">
          <span>{t("Remembered it already?")}</span>
          <Link to="/login" className="auth-link">
            {t("Back to Login")}
          </Link>
        </div>
      }
    >
      <form className="auth-form" onSubmit={handlePasswordReset}>
        <AuthField label={t("Email")} htmlFor="email">
          <input
            className="auth-input"
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
            autoComplete="email"
            placeholder={t("you@example.com")}
          />
        </AuthField>

        {error ? <AuthMessage tone="error">{error}</AuthMessage> : null}
        {message ? <AuthMessage tone="success">{message}</AuthMessage> : null}

        <button type="submit" className="auth-button" disabled={isLoading}>
          {isLoading ? t("Sending...") : t("Send Reset Link")}
        </button>
      </form>
    </AuthPageLayout>
  );
};

export default ForgotPassword;
