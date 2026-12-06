import React from "react";
import isleImage from "./brandAssets";
import "./authPages.css";

export default function AuthPageLayout({
  title,
  subtitle,
  formEyebrow = "Isle Account",
  formTitle,
  formSubtitle,
  footer = null,
  compact = false,
  children,
}) {
  const heading = formTitle || title;
  const copy = formSubtitle || subtitle;

  return (
    <div className={`auth-page${compact ? " auth-page--compact" : ""}`}>
      <div className={`auth-page__frame${compact ? " auth-page__frame--compact" : ""}`}>
        <section className="auth-page__formPanel">
          <div className="auth-page__formHeader">
            <div className="auth-page__logoWrap auth-page__logoWrap--top">
              <img src={isleImage} alt="Isle" className="auth-page__logo" />
            </div>
            <div className="auth-page__formEyebrow">{formEyebrow}</div>
            <h1 className="auth-page__formTitle">{heading}</h1>
            {copy ? <p className="auth-page__formSubtitle">{copy}</p> : null}
          </div>

          {children}

          {footer ? <div className="auth-page__footer">{footer}</div> : null}
        </section>
      </div>
    </div>
  );
}

export function AuthField({ label, htmlFor, hint = "", className = "", children }) {
  const classes = ["auth-field", className].filter(Boolean).join(" ");

  return (
    <label className={classes} htmlFor={htmlFor}>
      <span className="auth-field__label">{label}</span>
      {children}
      {hint ? <span className="auth-field__hint">{hint}</span> : null}
    </label>
  );
}

export function AuthMessage({ tone = "error", children }) {
  return <div className={`auth-message auth-message--${tone}`}>{children}</div>;
}
