
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

const styles = {
  pageWrapper: {
    fontFamily: "var(--theme-font-body, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Ubuntu, 'Helvetica Neue', Helvetica, Arial, sans-serif)",
    background: "var(--theme-bg)",
    color: "var(--theme-text)",
    margin: 0,
    padding: 0,
    width: "100%",
    minHeight: "100dvh",
    display: "flex",
    flexDirection: "column",
    overflowX: "hidden",
  },
  nav: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px 20px",
    padding: "14px clamp(16px, 3vw, 28px)",
    background: "var(--theme-nav-bg)",
    color: "var(--theme-nav-text)",
    borderBottom: "1px solid var(--theme-border)",
    backdropFilter: "blur(16px)",
  },
  navItems: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px 24px",
    fontSize: "14px",
  },
  navLink: {
    color: "var(--theme-nav-text)",
    opacity: 0.74,
    textDecoration: "none",
  },
  navLinkActive: {
    color: "var(--theme-nav-text)",
    fontWeight: 700,
    textDecoration: "none",
  },
  logo: {
    marginRight: "24px",
    display: "flex",
    alignItems: "center",
  },
  logoImage: {
    height: "54px",
    width: "auto",
  },
  container: {
    flex: 1,
    overflowY: "auto",
    padding: "clamp(16px, 3vw, 32px)",
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-start",
  },
  form: {
    background: "var(--theme-surface)",
    borderRadius: "24px",
    padding: "clamp(18px, 4vw, 32px)",
    border: "1px solid var(--theme-border)",
    boxShadow: "var(--theme-shadow)",
    backdropFilter: "blur(18px)",
    maxWidth: "960px",
    width: "100%",
  },
  title: {
    fontSize: "clamp(1.6rem, 3vw, 2rem)",
    fontWeight: 700,
    marginBottom: "24px",
    color: "var(--theme-text)",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "20px",
  },
  fullWidth: {
    gridColumn: "1 / -1",
  },
  group: {
    marginBottom: 0,
  },
  label: {
    display: "block",
    marginBottom: "8px",
    fontWeight: 500,
    color: "var(--theme-text-soft)",
  },
  input: {
    width: "100%",
    minHeight: "46px",
    padding: "10px 12px",
    border: "1px solid var(--theme-border)",
    borderRadius: "14px",
    fontFamily: "inherit",
    fontSize: "14px",
    background: "var(--theme-surface-strong)",
    color: "var(--theme-text)",
  },
  textarea: {
    minHeight: "140px",
    resize: "vertical",
  },
  map: {
    height: "clamp(220px, 34vh, 320px)",
    borderRadius: "16px",
    marginBottom: "16px",
    backgroundColor: "var(--theme-surface-strong)",
    border: "1px solid var(--theme-border)",
    color: "var(--theme-text-soft)",
    display: "grid",
    placeItems: "center",
  },
  upload: {
    border: "2px dashed var(--theme-border)",
    borderRadius: "18px",
    padding: "24px",
    textAlign: "center",
    cursor: "pointer",
    background: "var(--theme-surface-strong)",
  },
  uploadIcon: {
    width: "40px",
    height: "40px",
    marginBottom: "12px",
    color: "var(--theme-text-muted)",
  },
  uploadText: {
    fontSize: "14px",
    color: "var(--theme-text-muted)",
  },
  button: {
    background: "linear-gradient(135deg, var(--theme-accent), var(--theme-accent-strong))",
    color: "#fff",
    border: "none",
    padding: "14px 24px",
    borderRadius: "999px",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
    width: "100%",
  },
};

const ReportIssue = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    issueType: '',
    urgency: '',
    description: '',
    latitude: '',
    longitude: ''
  });

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  return (
    <div style={styles.pageWrapper}>
      <nav style={styles.nav}>
        <a href="/chat" style={styles.logo}>
          <img src="/isle-ai-logo.png" alt="Isle Logo" style={styles.logoImage} />
        </a>
        <div style={styles.navItems}>
          <a href="/dashboard" style={styles.navLink}>{t("Dashboard")}</a>
          <a href="/report" style={styles.navLinkActive}>{t("Report Issue")}</a>
          <a href="/settings" style={styles.navLink}>{t("Settings")}</a>
        </div>
      </nav>

      <div style={styles.container}>
        <form style={styles.form}>
          <h1 style={styles.title}>{t("Report an Issue")}</h1>
          <div style={styles.grid}>
            <div style={styles.group}>
              <label style={styles.label}>{t("Issue Type")}</label>
              <select
                name="issueType"
                value={formData.issueType}
                onChange={handleChange}
                required
                style={styles.input}
              >
                <option value="">{t("Select issue type")}</option>
                <option value="traffic">{t("Traffic Problem")}</option>
                <option value="water">{t("Water Interruption")}</option>
                <option value="dumping">{t("Illegal Dumping")}</option>
                <option value="infrastructure">{t("Infrastructure Damage")}</option>
                <option value="other">{t("Other")}</option>
              </select>
            </div>

            <div style={styles.group}>
              <label style={styles.label}>{t("Urgency Level")}</label>
              <select
                name="urgency"
                value={formData.urgency}
                onChange={handleChange}
                required
                style={styles.input}
              >
                <option value="">{t("Select urgency")}</option>
                <option value="low">{t("Low")}</option>
                <option value="medium">{t("Medium")}</option>
                <option value="high">{t("High")}</option>
                <option value="critical">{t("Critical")}</option>
              </select>
            </div>

            <div style={{ ...styles.group, ...styles.fullWidth }}>
              <label style={styles.label}>{t("Issue Description")}</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                style={{ ...styles.input, ...styles.textarea }}
                placeholder={t("Please describe the issue in detail")}
                required
              />
            </div>

            <div style={{ ...styles.group, ...styles.fullWidth }}>
              <label style={styles.label}>{t("Location")}</label>
              <div id="map" style={styles.map}>[{t("Map Placeholder")}]</div>
              <input type="hidden" name="latitude" value={formData.latitude} />
              <input type="hidden" name="longitude" value={formData.longitude} />
            </div>

            <div style={{ ...styles.group, ...styles.fullWidth }}>
              <label style={styles.label}>{t("Upload Photos")}</label>
              <div style={styles.upload}>
                <svg style={styles.uploadIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <div style={styles.uploadText}>{t("Drag and drop files here or click to browse")}</div>
                <input type="file" multiple accept="image/*" style={{ display: 'none' }} />
              </div>
            </div>

            <div style={{ ...styles.group, ...styles.fullWidth }}>
              <button type="submit" style={styles.button}>{t("Submit Report")}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReportIssue;
