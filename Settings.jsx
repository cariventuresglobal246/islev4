import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import isleImage from './brandAssets';
import { useTheme } from './ThemeContext.jsx';
import { getLiveAccessToken, getStoredAccessToken } from './authToken';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

const THEME_PREVIEW_COPY = {
  default: {
    badgeKey: 'Signature',
    summaryKey: 'Keeps the current Isle atmosphere with polished blue gradients.',
  },
  national: {
    badgeKey: 'Flag palette',
    summaryKey: 'Clean white layout with strong national-color highlights.',
  },
  gamified: {
    badgeKey: 'Play mode',
    summaryKey: 'Bright layers, playful cards, and motion-driven personality.',
  },
  classy: {
    badgeKey: 'Premium',
    summaryKey: 'Refined serif presentation with a dressed-up finish.',
  },
  smoky: {
    badgeKey: 'Noir',
    summaryKey: 'Smoky black panels with white text and low-glare contrast.',
  },
  mono: {
    badgeKey: 'Mono',
    summaryKey: 'Pure black and pure white for the cleanest possible contrast.',
  },
};

const TOURISM_TAB_LANGUAGE_OPTIONS = [
  { id: 'en', labelKey: 'English (Antigua, Bahamas, Barbados, Jamaica, Trinidad, etc.)' },
  { id: 'es', labelKey: 'Espanol / Spanish (Cuba, Dominican Republic, Puerto Rico)' },
  { id: 'fr', labelKey: 'Francais / French (Guadeloupe, Martinique, St. Barts, St. Martin)' },
  { id: 'ht', labelKey: 'Kreyol Ayisyen / Haitian Creole (Haiti)' },
  { id: 'nl', labelKey: 'Nederlands / Dutch (Aruba, Bonaire, Curacao, Sint Maarten)' },
  { id: 'pap', labelKey: 'Papiamento (Aruba, Bonaire, Curacao)' },
];

const SUPPORTED_SETTINGS_LANGUAGES = new Set(TOURISM_TAB_LANGUAGE_OPTIONS.map((option) => option.id));

const normalizeSettingsLanguage = (language) => {
  const normalized = String(language || 'en').split('-')[0].trim().toLowerCase();
  return SUPPORTED_SETTINGS_LANGUAGES.has(normalized) ? normalized : 'en';
};

function Settings() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const { appearance, setMode, setTheme, themeOptions, modeOptions } = useTheme();

  const queryParams = new URLSearchParams(location.search);
  const scrollTo = queryParams.get('scrollTo');
  const profileRef = useRef(null);
  const passwordRef = useRef(null);
  const normalizedCurrentLanguage = normalizeSettingsLanguage(i18n.resolvedLanguage || i18n.language || 'en');

  const [csrfToken, setCsrfToken] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    organizationName: 'Acme Corp',
    displayName: 'John Doe',
    plan: 'Pro',
    cardNumber: '**** **** **** 1234',
    billingEmail: 'billing@acmecorp.com',
    password: '',
    notificationsEmail: true,
    notificationsSMS: false,
    privacyProfilePublic: true,
    deleteConfirmation: '',
    language: normalizedCurrentLanguage,
  });

  useEffect(() => {
    const reqId = api.interceptors.request.use(async (cfg) => {
      if (csrfToken) cfg.headers['X-CSRF-Token'] = csrfToken;
      const token = getStoredAccessToken() || await getLiveAccessToken();
      if (token) cfg.headers.Authorization = `Bearer ${token}`;
      return cfg;
    });
    const resId = api.interceptors.response.use(
      (response) => response,
      (err) => {
        if (err?.response?.status === 401) {
          navigate('/login', { replace: true });
        }
        return Promise.reject(err);
      }
    );
    return () => {
      api.interceptors.request.eject(reqId);
      api.interceptors.response.eject(resId);
    };
  }, [csrfToken, navigate]);

  useEffect(() => {
    const load = async () => {
      try {
        const csrf = await api.get('/api/csrf-token');
        setCsrfToken(csrf.data?.csrfToken);

        const me = await api.get('/auth/me');
        setUser(me.data?.user || null);

        const prof = await api.get('/api/profile');
        setProfile(prof.data || null);

        setFormData((prev) => ({
          ...prev,
          displayName: prof.data?.name || me.data?.user?.username || prev.displayName,
          billingEmail: prof.data?.email || prev.billingEmail,
        }));
      } catch (err) {
        console.error('Settings init failed:', err?.response?.data || err.message);
        setMessage({ text: i18n.t('Failed to fetch user data. Please log in again.'), type: 'error' });
        setTimeout(() => navigate('/login', { replace: true }), 1500);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [i18n, navigate]);

  useEffect(() => {
    setFormData((prev) =>
      prev.language === normalizedCurrentLanguage
        ? prev
        : { ...prev, language: normalizedCurrentLanguage }
    );
  }, [normalizedCurrentLanguage]);

  useEffect(() => {
    if (!scrollTo) return;
    if (scrollTo === 'profile' && profileRef.current) {
      profileRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (scrollTo === 'password' && passwordRef.current) {
      passwordRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [scrollTo]);

  useEffect(() => {
    if (!message.text) return undefined;
    const timeoutId = window.setTimeout(() => setMessage({ text: '', type: '' }), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [message]);

  const pageClassName = useMemo(
    () => `settings-page theme-panel settings-page--${appearance.theme} settings-page--${appearance.mode}`,
    [appearance.mode, appearance.theme]
  );
  const activeThemeOption = themeOptions.find((option) => option.id === appearance.theme);
  const activeModeOption = modeOptions.find((option) => option.id === appearance.mode);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    const nextValue = name === 'language' ? normalizeSettingsLanguage(value) : value;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : nextValue }));
    if (name === 'language') i18n.changeLanguage(nextValue);
    setError('');
  };

  const handleProfileSave = (event) => {
    event.preventDefault();
    if (!formData.displayName || !formData.organizationName) {
      setError(t('Organization Name and Display Name are required.'));
      return;
    }
    setMessage({ text: t('Profile saved (display name change not yet wired to server).'), type: 'success' });
  };

  const handlePasswordUpdate = (event) => {
    event.preventDefault();
    if (formData.password.length < 6) {
      setError(t('Password must be at least 6 characters long.'));
      return;
    }
    setMessage({ text: t('Password update not available yet.'), type: 'error' });
  };

  const handleSave = (event) => {
    event.preventDefault();
    setMessage({ text: t('Settings saved!'), type: 'success' });
  };

  const initiateDeleteAccount = () => {
    if ((formData.deleteConfirmation || '').toLowerCase() !== 'delete') {
      setError(t("Please type 'delete' to confirm account deletion."));
      return;
    }
    setShowConfirmModal(true);
  };

  if (loading) {
    return (
      <div className={pageClassName}>
        <div className="settings-card">
          <h2 className="settings-card-title">{t('Loading your settings')}</h2>
        </div>
        <style>{styles}</style>
      </div>
    );
  }

  return (
    <div className={pageClassName}>
      <nav className="settings-nav">
        <Link to="/chat" className="settings-brand">
          <img src={isleImage} alt={t('Isle Logo')} className="settings-logo" />
          <div>
            <div className="settings-brand-title">ISLE</div>
            <div className="settings-brand-subtitle">{t('Appearance and account controls')}</div>
          </div>
        </Link>

        <div className="settings-nav-links">
          <NavLink to="/profile" className={({ isActive }) => `settings-nav-link${isActive ? ' settings-nav-link-active' : ''}`}>
            {t('Profile')}
          </NavLink>
          <NavLink to="/help" className={({ isActive }) => `settings-nav-link${isActive ? ' settings-nav-link-active' : ''}`}>
            {t('Help')}
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `settings-nav-link${isActive ? ' settings-nav-link-active' : ''}`}>
            {t('Settings')}
          </NavLink>
        </div>
      </nav>

      {message.text ? (
        <div className={`settings-toast settings-toast-${message.type || 'success'}`} role="status" aria-live="polite">
          {message.text}
        </div>
      ) : null}

      <main className="settings-content">
        <section className="settings-hero">
          <div>
            <div className="settings-eyebrow">{t('Appearance Studio')}</div>
            <h1 className="settings-title">{t('Shape the app with theme-driven personality')}</h1>
            <p className="settings-lead">
              {t(
                'Choose from your current default look, a national-colors design, a playful gamified style, or a classy premium mode. Each one can run in either light or dark.'
              )}
            </p>
          </div>
          <div className="settings-hero-pills">
            <span className="settings-pill">
              {t('Theme')}: {activeThemeOption ? t(activeThemeOption.label) : ''}
            </span>
            <span className="settings-pill">
              {t('Mode')}: {activeModeOption ? t(activeModeOption.label) : ''}
            </span>
          </div>
        </section>
        <section className="settings-card settings-card-accent">
          <div className="settings-card-header">
            <div>
              <h2 className="settings-card-title">{t('Appearance')}</h2>
              <p className="settings-card-copy">
                {t('Switch the app between four design systems and apply light or dark mode to any of them.')}
              </p>
            </div>
          </div>

          <div className="settings-section-block">
            <div className="settings-subtitle">{t('Design themes')}</div>
            <div className="theme-grid">
              {themeOptions.map((option) => {
                const preview = THEME_PREVIEW_COPY[option.id];
                const isActive = appearance.theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`theme-option-card${isActive ? ' is-active' : ''}`}
                    onClick={() => setTheme(option.id)}
                  >
                    <div className={`theme-preview theme-preview-${option.id}`}>
                      <div className="theme-preview-badge">{t(preview.badgeKey)}</div>
                      <div className="theme-preview-window">
                        <span className="theme-preview-line theme-preview-line-lg" />
                        <span className="theme-preview-line" />
                        <span className="theme-preview-line theme-preview-line-sm" />
                      </div>
                    </div>
                    <div className="theme-option-copy">
                      <div className="theme-option-title">{t(option.label)}</div>
                      <div className="theme-option-summary">{t(preview.summaryKey)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="settings-section-block">
            <div className="settings-subtitle">{t('Light and dark mode')}</div>
            <div className="mode-toggle-grid">
              {modeOptions.map((option) => {
                const isActive = appearance.mode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`mode-toggle${isActive ? ' is-active' : ''}`}
                    onClick={() => setMode(option.id)}
                  >
                    <span className="mode-toggle-title">{t(option.label)}</span>
                    <span className="mode-toggle-copy">
                      {t(option.id === 'light' ? 'Bright surfaces and crisp contrast.' : 'Richer depth with lower glare.')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSave}>
            <div className="settings-section-block">
              <div className="settings-subtitle">{t('Language')}</div>
              <label className="settings-label" htmlFor="language">
                {t('App language')}
              </label>
              <select
                id="language"
                name="language"
                value={formData.language}
                onChange={handleChange}
                className="settings-input"
              >
                {TOURISM_TAB_LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {t(option.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="settings-button settings-button-primary">
              {t('Save Preferences')}
            </button>
          </form>
        </section>

        <section ref={profileRef} className="settings-card">
          <h2 className="settings-card-title">{t('Profile Settings')}</h2>
          <form onSubmit={handleProfileSave}>
            <div className="settings-form-grid">
              <div>
                <label className="settings-label" htmlFor="organizationName">
                  {t('Organization Name')}
                </label>
                <input
                  id="organizationName"
                  name="organizationName"
                  value={formData.organizationName}
                  onChange={handleChange}
                  className="settings-input"
                  placeholder={t('Enter organization name')}
                />
              </div>

              <div>
                <label className="settings-label" htmlFor="displayName">
                  {t('Display Name')}
                </label>
                <input
                  type="text"
                  id="displayName"
                  name="displayName"
                  value={formData.displayName}
                  onChange={handleChange}
                  className="settings-input"
                  placeholder={t('Enter display name')}
                  required
                />
              </div>
            </div>

            <div className="settings-meta-row">
              <span className="settings-meta">{t('Current server name:')} {profile?.name ?? user?.username ?? '-'}</span>
              <span className="settings-meta">{t('Billing email:')} {profile?.email ?? formData.billingEmail}</span>
            </div>

            {error && (formData.displayName || formData.organizationName) ? <p className="settings-error">{error}</p> : null}

            <button type="submit" className="settings-button settings-button-primary">
              {t('Save Profile')}
            </button>
          </form>
        </section>

        <section ref={passwordRef} className="settings-card">
          <h2 className="settings-card-title">{t('Password & Security')}</h2>
          <form onSubmit={handlePasswordUpdate}>
            <label className="settings-label" htmlFor="password">
              {t('New Password')}
            </label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="settings-input"
              placeholder={t('Enter new password')}
              required
              minLength={6}
            />

            <p className="settings-note">{t('Password update endpoint is not yet implemented on the server.')}</p>

            <button type="submit" className="settings-button settings-button-primary">
              {t('Update Password')}
            </button>
          </form>
        </section>

       
        <section className="settings-card settings-danger-card">
          <h2 className="settings-card-title">{t('Danger Zone')}</h2>
          <div className="settings-stack">
            <label className="settings-label" htmlFor="deleteConfirmation">
              {t('Type delete to confirm account deletion')}
            </label>
            <input
              type="text"
              id="deleteConfirmation"
              name="deleteConfirmation"
              value={formData.deleteConfirmation}
              onChange={handleChange}
              className="settings-input"
              placeholder="delete"
            />
            <button type="button" className="settings-button settings-button-danger" onClick={initiateDeleteAccount}>
              {t('Delete My Account')}
            </button>
          </div>
        </section>
      </main>

      {showConfirmModal ? (
        <div className="settings-modal-overlay" role="dialog" aria-modal="true">
          <div className="settings-modal">
            <h3 className="settings-modal-title">{t('Confirm Deletion')}</h3>
            <p className="settings-modal-copy">{t('This action cannot be undone.')}</p>
            <div className="settings-modal-actions">
              <button
                type="button"
                className="settings-button settings-button-danger"
                onClick={() => {
                  setShowConfirmModal(false);
                  setMessage({ text: t('Account deletion not implemented yet.'), type: 'error' });
                }}
              >
                {t('I understand, continue')}
              </button>
              <button type="button" className="settings-button settings-button-secondary" onClick={() => setShowConfirmModal(false)}>
                {t('Cancel')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <style>{styles}</style>
    </div>
  );
}

const styles = `
  .settings-page {
    min-height: 100vh;
    min-height: 100dvh;
    width: min(1180px, calc(100vw - 32px));
    margin: 16px auto;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .settings-nav {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 18px 22px;
    border-radius: 22px;
    background: var(--theme-nav-bg);
    color: var(--theme-nav-text);
    border: 1px solid var(--theme-border);
    box-shadow: var(--theme-shadow);
  }

  .settings-brand {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    text-decoration: none;
    color: inherit;
    min-width: 0;
  }

  .settings-logo {
    width: 56px;
    height: 56px;
    object-fit: contain;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.18);
    padding: 6px;
  }

  .settings-brand-title {
    font-family: var(--theme-font-display);
    font-size: 1.15rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .settings-brand-subtitle {
    font-size: 0.9rem;
    color: var(--theme-nav-text);
    opacity: 0.68;
  }

  .settings-nav-links {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .settings-nav-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-decoration: none;
    color: var(--theme-nav-text);
    padding: 10px 14px;
    border-radius: 999px;
    border: 1px solid transparent;
    font-weight: 700;
    transition: transform 160ms ease, background 160ms ease, border-color 160ms ease;
  }

  .settings-nav-link:hover,
  .settings-nav-link-active {
    background: var(--theme-accent-soft);
    border-color: var(--theme-border);
    color: var(--theme-nav-text);
    transform: translateY(-1px);
  }

  .settings-toast {
    position: fixed;
    left: 50%;
    bottom: 24px;
    transform: translateX(-50%);
    z-index: 1100;
    padding: 12px 18px;
    border-radius: 999px;
    color: #fff;
    box-shadow: 0 16px 30px rgba(0, 0, 0, 0.22);
  }

  .settings-toast-success {
    background: linear-gradient(135deg, #059669, #10b981);
  }

  .settings-toast-error {
    background: linear-gradient(135deg, #b91c1c, #ef4444);
  }

  .settings-content {
    display: grid;
    gap: 20px;
  }

  .settings-hero,
  .settings-card {
    border-radius: 26px;
    border: 1px solid var(--theme-border);
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--theme-shadow);
    backdrop-filter: blur(18px);
  }

  .settings-hero {
    padding: 26px;
    display: grid;
    gap: 16px;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
  }

  .settings-card {
    padding: 24px;
  }

  .settings-card-accent {
    background:
      linear-gradient(135deg, var(--theme-accent-soft), transparent 45%),
      var(--theme-surface);
  }

  .settings-eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
    font-size: 0.78rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--theme-text-muted);
  }

  .settings-title {
    margin: 0;
    font-family: var(--theme-font-display);
    font-size: clamp(2rem, 3vw, 3.3rem);
    line-height: 1;
  }

  .settings-lead,
  .settings-card-copy,
  .settings-note,
  .settings-modal-copy,
  .theme-option-summary,
  .mode-toggle-copy {
    color: var(--theme-text-soft);
  }

  .settings-lead {
    margin: 12px 0 0;
    max-width: 65ch;
    line-height: 1.6;
  }

  .settings-hero-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: flex-end;
  }

  .settings-pill {
    padding: 10px 14px;
    border-radius: 999px;
    background: var(--theme-surface-strong);
    border: 1px solid var(--theme-border);
    font-weight: 700;
  }

  .settings-card-header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 18px;
    margin-bottom: 20px;
  }

  .settings-card-title,
  .settings-subtitle,
  .settings-modal-title,
  .theme-option-title,
  .mode-toggle-title {
    margin: 0;
    font-family: var(--theme-font-display);
  }

  .settings-card-title {
    font-size: 1.5rem;
    margin-bottom: 8px;
  }

  .settings-section-block + .settings-section-block {
    margin-top: 22px;
  }

  .settings-subtitle {
    margin-bottom: 12px;
    font-size: 1.05rem;
    font-weight: 800;
  }

  .theme-grid,
  .mode-toggle-grid {
    display: grid;
    gap: 14px;
  }

  .theme-grid,
  .mode-toggle-grid,
  .settings-form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .theme-option-card,
  .mode-toggle {
    width: 100%;
    text-align: left;
    border: 1px solid var(--theme-border);
    background: var(--theme-surface-strong);
    color: var(--theme-text);
    border-radius: 22px;
    cursor: pointer;
    transition: transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease, background 180ms ease;
  }

  .theme-option-card {
    padding: 14px;
    display: grid;
    gap: 14px;
  }

  .mode-toggle {
    padding: 16px 18px;
    display: grid;
    gap: 6px;
  }

  .theme-option-card:hover,
  .mode-toggle:hover,
  .theme-option-card.is-active,
  .mode-toggle.is-active {
    transform: translateY(-2px);
    border-color: var(--theme-accent);
    box-shadow: 0 16px 32px rgba(0, 0, 0, 0.14);
  }

  .theme-preview {
    min-height: 132px;
    border-radius: 18px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
    position: relative;
  }

  .theme-preview-default {
    background: linear-gradient(135deg, #06122a, #0c4da2 60%, #6dc8ff);
    color: #fff;
  }

  .theme-preview-national {
    background: linear-gradient(180deg, #ffffff, #f8fbff);
    color: #0f172a;
    box-shadow: inset 0 0 0 1px rgba(0, 37, 84, 0.08);
  }

  .theme-preview-national::after {
    content: '';
    position: absolute;
    inset: auto 0 0 0;
    height: 8px;
    background: linear-gradient(90deg, #0057b8 0 50%, #f4c300 50% 100%);
  }

  .theme-preview-gamified {
    background: linear-gradient(135deg, #ffdf8c, #8ef5ff 55%, #ffc7e7);
    color: #272343;
  }

  .theme-preview-gamified::before {
    content: '';
    position: absolute;
    width: 90px;
    height: 90px;
    right: -18px;
    top: -16px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.36);
    animation: settingsFloat 4s ease-in-out infinite alternate;
  }

  .theme-preview-classy {
    background: linear-gradient(135deg, #f9efe2, #ead8bf 60%, #d7b894);
    color: #4a2c16;
    font-family: Georgia, 'Times New Roman', serif;
  }

  .theme-preview-smoky {
    background: linear-gradient(135deg, #111111, #2b2b2b 55%, #4b4b4b);
    color: #ffffff;
  }

  .theme-preview-mono {
    background: linear-gradient(180deg, #ffffff, #fafafa);
    color: #000000;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.1);
  }

  .theme-preview-badge {
    align-self: start;
    padding: 6px 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.24);
    backdrop-filter: blur(6px);
    font-size: 0.75rem;
    font-weight: 800;
  }

  .theme-preview-window {
    display: grid;
    gap: 8px;
    padding: 16px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.24);
    backdrop-filter: blur(10px);
  }

  .theme-preview-line {
    display: block;
    height: 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.8);
    width: 80%;
  }

  .theme-preview-national .theme-preview-line {
    background: rgba(0, 37, 84, 0.16);
  }

  .theme-preview-classy .theme-preview-line {
    background: rgba(74, 44, 22, 0.16);
  }

  .theme-preview-mono .theme-preview-line {
    background: rgba(0, 0, 0, 0.14);
  }

  .theme-preview-line-lg {
    width: 60%;
    height: 14px;
  }

  .theme-preview-line-sm {
    width: 42%;
  }

  .settings-label {
    display: block;
    margin-bottom: 8px;
    font-weight: 700;
  }

  .settings-input {
    width: 100%;
    border: 1px solid var(--theme-border);
    border-radius: 16px;
    background: var(--theme-surface-strong);
    color: var(--theme-text);
    padding: 14px 16px;
    font: inherit;
    outline: none;
    transition: border-color 160ms ease, transform 160ms ease, background 160ms ease;
  }

  .settings-input:focus {
    border-color: var(--theme-accent);
    transform: translateY(-1px);
  }

  .settings-form-grid {
    display: grid;
    gap: 16px;
  }

  .settings-meta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 18px;
    margin: 14px 0 18px;
  }

  .settings-meta {
    color: var(--theme-text-muted);
    font-size: 0.92rem;
  }

  .settings-stack {
    display: grid;
    gap: 14px;
  }

  .settings-checkbox-row {
    display: flex;
    align-items: center;
    gap: 12px;
    font-weight: 600;
  }

  .settings-checkbox-row input {
    width: 18px;
    height: 18px;
    accent-color: var(--theme-accent);
  }

  .settings-button {
    border: none;
    border-radius: 999px;
    padding: 12px 18px;
    font: inherit;
    font-weight: 800;
    cursor: pointer;
    transition: transform 160ms ease, box-shadow 160ms ease;
  }

  .settings-button:hover {
    transform: translateY(-1px);
    box-shadow: 0 14px 26px rgba(0, 0, 0, 0.16);
  }

  .settings-button-primary {
    background: linear-gradient(135deg, var(--theme-accent), var(--theme-accent-strong));
    color: #fff;
  }

  .settings-button-secondary {
    background: var(--theme-surface-strong);
    color: var(--theme-text);
    border: 1px solid var(--theme-border);
  }

  .settings-button-danger {
    background: linear-gradient(135deg, #b91c1c, #ef4444);
    color: #fff;
  }

  .settings-danger-card {
    border-color: rgba(239, 68, 68, 0.34);
  }

  .settings-error {
    color: #fecaca;
    background: rgba(185, 28, 28, 0.22);
    border: 1px solid rgba(239, 68, 68, 0.3);
    padding: 10px 12px;
    border-radius: 14px;
  }

  .settings-modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(2, 6, 23, 0.5);
    display: grid;
    place-items: center;
    padding: 16px;
    z-index: 1200;
  }

  .settings-modal {
    width: min(460px, 100%);
    border-radius: 24px;
    border: 1px solid var(--theme-border);
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--theme-shadow);
    padding: 24px;
  }

  .settings-modal-title {
    font-size: 1.4rem;
    margin-bottom: 10px;
  }

  .settings-modal-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    margin-top: 18px;
  }

  .settings-page--gamified .settings-card,
  .settings-page--gamified .settings-hero,
  .settings-page--gamified .theme-option-card,
  .settings-page--gamified .mode-toggle {
    animation: settingsBob 6s ease-in-out infinite alternate;
  }

  .settings-page--national .settings-card-accent {
    background:
      linear-gradient(90deg, rgba(0, 87, 184, 0.1), transparent 22%, transparent 78%, rgba(244, 195, 0, 0.16)),
      var(--theme-surface);
  }

  .settings-page--default.settings-page--light .settings-nav-link {
    background: rgba(15, 23, 42, 0.05);
    border-color: rgba(15, 23, 42, 0.08);
  }

  .settings-page--default.settings-page--light .settings-nav-link:hover,
  .settings-page--default.settings-page--light .settings-nav-link-active {
    background: rgba(51, 161, 255, 0.16);
    border-color: rgba(51, 161, 255, 0.34);
    box-shadow: 0 10px 22px rgba(15, 23, 42, 0.08);
  }

  @keyframes settingsBob {
    0% { transform: translateY(0); }
    100% { transform: translateY(-2px); }
  }

  @keyframes settingsFloat {
    0% { transform: translateY(0); }
    100% { transform: translateY(10px); }
  }

  @media (max-width: 900px) {
    .settings-page {
      width: calc(100vw - 20px);
      padding: 14px;
      margin: 10px auto;
    }

    .settings-nav,
    .settings-hero,
    .settings-card {
      padding: 18px;
    }

    .settings-hero,
    .theme-grid,
    .mode-toggle-grid,
    .settings-form-grid {
      grid-template-columns: 1fr;
    }

    .settings-hero-pills {
      justify-content: flex-start;
    }
  }

  @media (max-width: 640px) {
    .settings-nav {
      flex-direction: column;
      align-items: stretch;
    }

    .settings-brand-subtitle {
      display: none;
    }

    .settings-nav-links {
      width: 100%;
      justify-content: space-between;
    }

    .settings-nav-link {
      flex: 1 1 0;
      text-align: center;
    }

    .settings-title {
      font-size: 1.9rem;
    }

    .settings-modal-actions {
      flex-direction: column;
    }

    .settings-button {
      width: 100%;
    }
  }
`;

export default Settings;
