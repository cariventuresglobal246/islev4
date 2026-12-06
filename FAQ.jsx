import React, { useMemo, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  CircleHelp,
  Download,
  FileText,
  LifeBuoy,
  Mail,
  MessageSquareText,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import isleImage from "./brandAssets";
import { helpPolicies, supportPhone } from "./helpResources";

function PhoneButton() {
  return (
    <a href={supportPhone.href} className="faq-button faq-button-secondary">
      <Phone size={17} aria-hidden="true" />
      {supportPhone.display}
    </a>
  );
}

function EmailButton({ t }) {
  const email = "Info@cariventuresglobal.com";
  const subject = encodeURIComponent(t("ISLE AI Support"));
  const body = encodeURIComponent(t("Hello, I have a question about ISLE AI."));

  return (
    <a
      href={`https://mail.google.com/mail/?view=cm&fs=1&to=${email}&su=${subject}&body=${body}`}
      className="faq-button faq-button-primary"
      target="_blank"
      rel="noopener noreferrer"
    >
      <Mail size={17} aria-hidden="true" />
      {t("Email Support")}
    </a>
  );
}

function HelpPage() {
  const { t } = useTranslation();
  const [expandedFAQ, setExpandedFAQ] = useState(0);

  const faqItems = useMemo(
    () => [
      {
        question: "What is ISLE AI, and how does it support Barbados first?",
        answer:
          "ISLE AI is a Caribbean-first platform designed to make everyday planning, discovery, and support more useful through guided AI experiences. Barbados is the launch base, with tools built around local travel, hospitality, and practical daily use before expanding across the region.",
      },
      {
        question: "Why are prompts limited in ISLE AI?",
        answer:
          "Prompt limits help keep the experience reliable, fast, and fair for everyone using the platform. They also help us manage system performance as the product grows and new features roll out.",
      },
      {
        question: "How can I use ISLE AI in Barbados?",
        answer:
          "Create an account, open the app, and start with the guided chat or tourism tools. ISLE AI can help with recommendations, local discovery, hospitality planning, and other tailored experiences built around Barbados and the wider Caribbean.",
      },
      {
        question: "How does ISLE AI protect my data?",
        answer:
          "ISLE AI uses secure infrastructure, encrypted services, and privacy-conscious workflows to protect user information. We focus on keeping personal data limited to what is needed for the experience and handling it with clear safeguards.",
      },
      {
        question: "How can ISLE AI benefit Barbados?",
        answer:
          "ISLE AI is built to support local innovation, hospitality growth, and digital adoption. The platform can help create new opportunities for businesses, improve traveler experiences, and contribute to a stronger regional tech ecosystem.",
      },
    ],
    []
  );

  const topicCards = useMemo(
    () => [
      {
        icon: Sparkles,
        title: "Getting Started",
        copy: "Learn the basics quickly, from account setup to using chat and tourism tools with confidence.",
      },
      {
        icon: BookOpen,
        title: "Using the Platform",
        copy: "Understand how ISLE works across planning, recommendations, saved chats, and support flows.",
      },
      {
        icon: ShieldCheck,
        title: "Privacy and Trust",
        copy: "See how account details, sessions, and personal information are handled across the app.",
      },
    ],
    []
  );

  const quickPills = useMemo(
    () => [
      "AI Guidance",
      "Travel Support",
      "Account Help",
      "Barbados First",
    ],
    []
  );

  const toggleFAQ = (index) => {
    setExpandedFAQ((current) => (current === index ? null : index));
  };

  return (
    <div className="faq-page">
      <nav className="faq-nav">
        <Link to="/chat" className="faq-brand">
          <img src={isleImage} alt={t("Isle Logo")} className="faq-logo" />
          <div>
            <div className="faq-brand-title">ISLE</div>
            <div className="faq-brand-subtitle">{t("Help, guidance, and support")}</div>
          </div>
        </Link>

        <div className="faq-nav-links">
          <NavLink to="/profile" className={({ isActive }) => `faq-nav-link${isActive ? " faq-nav-link-active" : ""}`}>
            {t("Profile")}
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `faq-nav-link${isActive ? " faq-nav-link-active" : ""}`}>
            {t("Settings")}
          </NavLink>
          <NavLink to="/help" className={({ isActive }) => `faq-nav-link${isActive ? " faq-nav-link-active" : ""}`}>
            {t("Help")}
          </NavLink>
          <NavLink to="/install" className={({ isActive }) => `faq-nav-link${isActive ? " faq-nav-link-active" : ""}`}>
            {t("Install ISLE")}
          </NavLink>
        </div>
      </nav>

      <main className="faq-content">
        <section className="faq-hero theme-panel">
          <div>
            <div className="faq-eyebrow">
              <CircleHelp size={16} aria-hidden="true" />
              {t("Support Center")}
            </div>
            <h1 className="faq-title">{t("Answers that feel native to the rest of Isle")}</h1>
            <p className="faq-lead">
              {t(
                "Find fast answers, platform guidance, and direct support without leaving the same theme-driven experience used across the rest of the app."
              )}
            </p>
            <div className="faq-pill-row">
              {quickPills.map((pill) => (
                <span key={pill} className="faq-pill">
                  {t(pill)}
                </span>
              ))}
            </div>
          </div>

          <div className="faq-hero-side">
            <div className="faq-hero-badge">
              <LifeBuoy size={18} aria-hidden="true" />
              {t("Support when you need it")}
            </div>
            <p className="faq-hero-note">
              {t("Browse the most common questions first, then reach out directly if you still need a hand.")}
            </p>
            <EmailButton t={t} />
            <PhoneButton />
            <a href="#policies" className="faq-inline-link">{t("View our policies")}</a>
          </div>
        </section>

        <section className="faq-topic-grid">
          {topicCards.map((card) => {
            const Icon = card.icon;
            return (
              <article key={card.title} className="faq-topic-card theme-panel">
                <div className="faq-topic-icon">
                  <Icon size={20} aria-hidden="true" />
                </div>
                <h2 className="faq-topic-title">{t(card.title)}</h2>
                <p className="faq-topic-copy">{t(card.copy)}</p>
              </article>
            );
          })}
        </section>

        <section className="faq-grid">
          <article className="faq-card theme-panel">
            <div className="faq-card-header">
              <div>
                <div className="faq-section-label">{t("Frequently Asked Questions")}</div>
                <h2 className="faq-card-title">{t("What people usually want to know first")}</h2>
              </div>
              <span className="faq-card-chip">{faqItems.length} {t("questions")}</span>
            </div>

            <div className="faq-list">
              {faqItems.map((item, index) => {
                const isOpen = expandedFAQ === index;
                const answerId = `faq-answer-${index}`;
                return (
                  <div key={item.question} className={`faq-item${isOpen ? " faq-item-open" : ""}`}>
                    <button
                      type="button"
                      className="faq-question"
                      onClick={() => toggleFAQ(index)}
                      aria-expanded={isOpen}
                      aria-controls={answerId}
                    >
                      <span className="faq-question-index">{String(index + 1).padStart(2, "0")}</span>
                      <span className="faq-question-text">{t(item.question)}</span>
                      <ChevronDown className={`faq-chevron${isOpen ? " faq-chevron-open" : ""}`} size={18} aria-hidden="true" />
                    </button>
                    {isOpen ? (
                      <div id={answerId} className="faq-answer">
                        {t(item.answer)}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </article>

          <aside className="faq-side-stack">
            <section id="contact" className="faq-card faq-card-accent theme-panel">
              <div className="faq-side-icon">
                <MessageSquareText size={20} aria-hidden="true" />
              </div>
              <h2 className="faq-card-title">{t("Still need support?")}</h2>
              <p className="faq-card-copy">
                {t("If the answer is not here, contact the team directly and we will point you to the right next step.")}
              </p>
              <div className="faq-action-stack">
                <EmailButton t={t} />
                <PhoneButton />
                <Link to="/chat" className="faq-button faq-button-secondary">
                  <ArrowRight size={17} aria-hidden="true" />
                  {t("Return to Chat")}
                </Link>
              </div>
              <p className="faq-fallback-copy">
                {t("If the button does not open, email")}{" "}
                <a href="mailto:Info@cariventuresglobal.com" className="faq-inline-link">
                  Info@cariventuresglobal.com
                </a>{" "}
                {t("directly")}.
              </p>
            </section>

            <section className="faq-card theme-panel">
              <div className="faq-section-label">{t("Quick Guidance")}</div>
              <ul className="faq-guidance-list">
                <li>{t("Use Help for product questions, feature guidance, and support contact details.")}</li>
                <li>{t("Use Settings when you want to change how Isle looks, feels, or behaves for your account.")}</li>
                <li>{t("Use Baje when you are ready to continue with chat, planning, or saved conversations.")}</li>
              </ul>
            </section>
          </aside>
        </section>
        <section id="policies" className="faq-card theme-panel" aria-labelledby="help-policies-title">
          <div className="faq-section-label">
            <ShieldCheck size={16} aria-hidden="true" />
            {t("Policies & customer protection")}
          </div>
          <h2 id="help-policies-title" className="faq-card-title">{t("ISLE AI policies")}</h2>
          <p className="faq-card-copy faq-policies-intro">{t("Read or download our official policy documents. PDFs open in a new tab.")}</p>
          <div className="faq-policy-grid">
            {helpPolicies.map((policy) => (
              <article key={policy.href} className="faq-policy-card">
                <FileText size={22} aria-hidden="true" />
                <h3>{t(policy.title)}</h3>
                <span className="faq-policy-meta">PDF · {policy.pages} {t("pages")}</span>
                <div className="faq-policy-actions">
                  <a href={policy.href} target="_blank" rel="noopener noreferrer" className="faq-button faq-button-secondary" aria-label={`${t("View PDF")}: ${t(policy.title)}`}>
                    <ArrowRight size={16} aria-hidden="true" />{t("View PDF")}
                  </a>
                  <a href={policy.href} download className="faq-inline-link" aria-label={`${t("Download")}: ${t(policy.title)}`}>
                    <Download size={16} aria-hidden="true" />{t("Download")}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <style>{styles}</style>
    </div>
  );
}

const styles = `
  #contact, #policies { scroll-margin-top: 24px; }
  .faq-policies-intro { margin: 12px 0 20px; }
  .faq-policy-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
    gap: 16px;
  }
  .faq-policy-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    padding: 20px;
    min-width: 0;
    border: 1px solid var(--theme-border);
    border-radius: 20px;
    background: var(--theme-surface-strong);
  }
  .faq-policy-card h3 { margin: 0; font-size: 1.1rem; line-height: 1.4; }
  .faq-policy-meta { color: var(--theme-text-muted); font-size: .85rem; }
  .faq-policy-actions {
    margin-top: auto;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 16px;
    padding-top: 4px;
  }
  .faq-policy-actions .faq-inline-link { display: inline-flex; align-items: center; gap: 6px; }
  .faq-page {
    /* Match the app's clay surfaces, which stay light regardless of saved theme. */
    --theme-text: var(--clay-ink, #102536);
    --theme-text-soft: #465e71;
    --theme-text-muted: #516779;
    --theme-surface-strong: var(--clay-surface, #eef7fb);
    --theme-accent: #1266a2;
    --theme-accent-strong: #0c5487;
    min-height: 100vh;
    min-height: 100dvh;
    width: min(1180px, calc(100vw - 32px));
    margin: 16px auto;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .faq-nav {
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

  .faq-brand {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    text-decoration: none;
    color: inherit;
    min-width: 0;
  }

  .faq-logo {
    width: 56px;
    height: 56px;
    object-fit: contain;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.18);
    padding: 6px;
  }

  .faq-brand-title {
    font-family: var(--theme-font-display);
    font-size: 1.15rem;
    font-weight: 800;
    letter-spacing: 0.06em;
  }

  .faq-brand-subtitle {
    font-size: 0.92rem;
    color: var(--theme-text-muted);
  }

  .faq-nav-links {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .faq-nav-link {
    text-decoration: none;
    color: inherit;
    padding: 10px 14px;
    border-radius: 999px;
    border: 1px solid transparent;
    transition: transform 160ms ease, background 160ms ease, border-color 160ms ease;
  }

  .faq-nav-link:hover,
  .faq-nav-link-active {
    background: var(--theme-accent-soft);
    border-color: var(--theme-border);
    transform: translateY(-1px);
  }

  .faq-content {
    display: grid;
    gap: 20px;
  }

  .faq-hero,
  .faq-card,
  .faq-topic-card {
    border-radius: 26px;
    border: 1px solid var(--theme-border);
    background: var(--theme-surface);
    color: var(--theme-text);
    box-shadow: var(--theme-shadow);
    backdrop-filter: blur(18px);
  }

  .faq-hero {
    padding: 28px;
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(280px, 0.8fr);
    gap: 22px;
    background:
      linear-gradient(135deg, var(--theme-accent-soft), transparent 42%),
      var(--theme-surface);
  }

  .faq-eyebrow,
  .faq-section-label {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 0.78rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: var(--theme-text-muted);
  }

  .faq-title,
  .faq-card-title,
  .faq-topic-title {
    margin: 0;
    font-family: var(--theme-font-display);
  }

  .faq-title {
    margin-top: 14px;
    font-size: clamp(2.05rem, 3vw, 3.3rem);
    line-height: 1;
    max-width: 12ch;
  }

  .faq-lead,
  .faq-card-copy,
  .faq-topic-copy,
  .faq-hero-note,
  .faq-fallback-copy,
  .faq-answer {
    color: var(--theme-text-soft);
  }

  .faq-lead {
    margin: 14px 0 0;
    max-width: 62ch;
    line-height: 1.65;
  }

  .faq-pill-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 20px;
  }

  .faq-pill,
  .faq-card-chip,
  .faq-hero-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 999px;
    background: var(--theme-surface-strong);
    border: 1px solid var(--theme-border);
    font-weight: 700;
  }

  .faq-hero-side {
    display: grid;
    gap: 16px;
    align-content: start;
    padding: 18px;
    border-radius: 22px;
    background: var(--theme-surface-strong);
    border: 1px solid var(--theme-border);
  }

  .faq-hero-note,
  .faq-card-copy,
  .faq-topic-copy,
  .faq-fallback-copy,
  .faq-guidance-list {
    margin: 0;
    line-height: 1.6;
  }

  .faq-topic-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }

  .faq-topic-card {
    padding: 22px;
    display: grid;
    gap: 12px;
    background:
      linear-gradient(160deg, var(--theme-surface-strong), transparent 60%),
      var(--theme-surface);
  }

  .faq-topic-icon,
  .faq-side-icon {
    width: 46px;
    height: 46px;
    display: grid;
    place-items: center;
    border-radius: 16px;
    background: var(--theme-accent-soft);
    color: var(--theme-text);
    border: 1px solid var(--theme-border);
  }

  .faq-topic-title {
    font-size: 1.22rem;
  }

  .faq-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(300px, 0.8fr);
    gap: 20px;
    align-items: start;
  }

  .faq-card {
    padding: 24px;
  }

  .faq-card-accent {
    background:
      linear-gradient(135deg, var(--theme-accent-soft), transparent 44%),
      var(--theme-surface);
  }

  .faq-card-header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 16px;
    margin-bottom: 20px;
  }

  .faq-card-title {
    margin-top: 8px;
    font-size: 1.55rem;
  }

  .faq-list {
    display: grid;
    gap: 14px;
  }

  .faq-item {
    border-radius: 20px;
    border: 1px solid var(--theme-border);
    background: var(--theme-surface-strong);
    overflow: hidden;
    transition: transform 180ms ease, border-color 180ms ease, background 180ms ease;
  }

  .faq-item:hover,
  .faq-item-open {
    transform: translateY(-1px);
    border-color: color-mix(in srgb, var(--theme-accent) 35%, var(--theme-border));
    background: color-mix(in srgb, var(--theme-surface-strong) 82%, var(--theme-accent-soft));
  }

  .faq-question {
    width: 100%;
    border: 0;
    background: transparent;
    color: inherit;
    padding: 18px 18px 18px 16px;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 14px;
    align-items: center;
    text-align: left;
    cursor: pointer;
    font: inherit;
  }

  .faq-question-index {
    width: 36px;
    height: 36px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    background: var(--theme-accent-soft);
    border: 1px solid var(--theme-border);
    font-size: 0.84rem;
    font-weight: 800;
  }

  .faq-question-text {
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.45;
  }

  .faq-chevron {
    transition: transform 180ms ease;
    opacity: 0.85;
  }

  .faq-chevron-open {
    transform: rotate(180deg);
  }

  .faq-answer {
    padding: 0 18px 20px 66px;
  }

  .faq-side-stack {
    display: grid;
    gap: 20px;
  }

  .faq-action-stack {
    display: grid;
    gap: 12px;
    margin-top: 20px;
  }

  .faq-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 46px;
    padding: 12px 16px;
    border-radius: 16px;
    text-decoration: none;
    font-weight: 800;
    border: 1px solid transparent;
    transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease, background 160ms ease;
  }

  .faq-button-primary {
    background: linear-gradient(135deg, var(--theme-accent), var(--theme-accent-strong));
    color: #fff;
    box-shadow: 0 18px 34px color-mix(in srgb, var(--theme-accent) 28%, transparent);
  }

  .faq-button-secondary {
    background: var(--theme-surface-strong);
    color: var(--theme-text);
    border-color: var(--theme-border);
  }

  .faq-button:hover {
    transform: translateY(-1px);
    box-shadow: 0 16px 28px rgba(0, 0, 0, 0.12);
  }

  .faq-inline-link {
    color: var(--theme-accent);
    text-decoration: none;
    font-weight: 700;
  }

  .faq-inline-link:hover {
    text-decoration: underline;
  }

  .faq-guidance-list {
    padding-left: 18px;
    display: grid;
    gap: 12px;
  }

  @media (max-width: 980px) {
    .faq-hero,
    .faq-grid,
    .faq-topic-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 760px) {
    .faq-page {
      width: min(100vw, calc(100vw - 20px));
      padding: 12px 0 20px;
      gap: 16px;
    }

    .faq-nav,
    .faq-hero,
    .faq-card,
    .faq-topic-card {
      border-radius: 22px;
    }

    .faq-nav {
      margin: 0 10px;
      padding: 16px;
      flex-direction: column;
      align-items: stretch;
    }

    .faq-content {
      padding: 0 10px;
    }

    .faq-brand {
      width: 100%;
    }

    .faq-nav-links {
      width: 100%;
    }

    .faq-nav-link {
      flex: 1 1 0;
      text-align: center;
    }

    .faq-hero,
    .faq-card,
    .faq-topic-card {
      padding: 20px;
    }

    .faq-title {
      max-width: none;
      font-size: clamp(1.85rem, 9vw, 2.6rem);
    }

    .faq-question {
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 12px;
      padding: 16px 16px 16px 14px;
    }

    .faq-question-index {
      width: 32px;
      height: 32px;
      border-radius: 10px;
    }

    .faq-answer {
      padding: 0 16px 18px 58px;
    }
  }
`;

export default HelpPage;
