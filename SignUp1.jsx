import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "./lib/supabaseClient";
import AuthPageLayout, { AuthField, AuthMessage } from "./AuthPageLayout";

const Signup1 = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: "",
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { email, username, password, confirmPassword } = formData;
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();

    if (password !== confirmPassword) {
      setError(t("Passwords do not match."));
      return;
    }

    setIsLoading(true);
    setError("");
    setSuccess("");

    try {
      const { data: existingUser, error: checkError } = await supabase
        .from("profiles")
        .select("id, username, email")
        .or(`username.eq.${normalizedUsername},email.eq.${normalizedEmail}`)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existingUser) {
        const usernameTaken =
          String(existingUser.username || "").trim().toLowerCase() === normalizedUsername.toLowerCase();

        if (usernameTaken) {
          setError(t("This username is already taken. Please choose another one."));
        } else {
          setError(t("This email is already registered. Please log in instead."));
        }

        setIsLoading(false);
        return;
      }

      const { data, error: signupError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            account_type: "user",
            username: normalizedUsername,
            display_name: normalizedUsername,
            isFirstTimeUser: true,
          },
          redirectTo: `${window.location.origin}/login`,
        },
      });

      if (signupError) {
        setError(signupError.message || t("Signup failed. Please try again."));
        return;
      }

      if (data?.user) {
        setSuccess(t("Signup successful! Please check your email to confirm, then log in."));
        setTimeout(() => navigate("/login"), 2000);
      } else {
        setError(t("Signup failed. No user data returned."));
      }
    } catch (err) {
      console.error("Signup error:", err);
      setError(err.message || t("Signup failed. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthPageLayout
      title={t("Create your Isle account")}
      subtitle={t("Set up your profile once and keep your travel plans, chats, and preferences in one place.")}
      formEyebrow={t("New account")}
      formTitle={t("Sign Up")}
      formSubtitle={t("Use an email and username you'll want attached to your Isle profile.")}
      highlights={[
        t("Start with a clean, theme-aware workspace that matches the rest of the app."),
        t("Your username helps personalize the profile and account experience."),
        t("After sign-up, confirm your email and jump right into the main Isle flow."),
      ]}
      footer={
        <div className="auth-linkRow">
          <span>{t("Already have an account?")}</span>
          <Link to="/login" className="auth-link">
            {t("Login")}
          </Link>
        </div>
      }
    >
      <form className="auth-form auth-form--dense" onSubmit={handleSubmit}>
        <div className="auth-form__grid">
          <AuthField label={t("Email")} htmlFor="email">
            <input
              className="auth-input"
              type="email"
              name="email"
              id="email"
              required
              value={formData.email}
              onChange={handleChange}
              disabled={isLoading}
              autoComplete="email"
              placeholder={t("you@example.com")}
            />
          </AuthField>

          <AuthField label={t("Username")} htmlFor="username">
            <input
              className="auth-input"
              type="text"
              name="username"
              id="username"
              required
              value={formData.username}
              onChange={handleChange}
              disabled={isLoading}
              autoComplete="username"
              placeholder={t("Choose a username")}
            />
          </AuthField>

          <AuthField label={t("Password")} htmlFor="password">
            <input
              className="auth-input"
              type="password"
              name="password"
              id="password"
              required
              value={formData.password}
              onChange={handleChange}
              disabled={isLoading}
              autoComplete="new-password"
              placeholder={t("Create a password")}
            />
          </AuthField>

          <AuthField label={t("Confirm Password")} htmlFor="confirmPassword">
            <input
              className="auth-input"
              type="password"
              name="confirmPassword"
              id="confirmPassword"
              required
              value={formData.confirmPassword}
              onChange={handleChange}
              disabled={isLoading}
              autoComplete="new-password"
              placeholder={t("Repeat your password")}
            />
          </AuthField>
        </div>

        {error ? <AuthMessage tone="error">{error}</AuthMessage> : null}
        {success ? <AuthMessage tone="success">{success}</AuthMessage> : null}

        <button type="submit" className="auth-button" disabled={isLoading}>
          {isLoading ? t("Signing up...") : t("Sign Up")}
        </button>
      </form>
    </AuthPageLayout>
  );
};

export default Signup1;
