import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  getMyTripSpendingBucketLabel,
  getMyTripText,
  translateMyTripValue,
} from "./myTripCopy";

export default function ProgressTab({ S, tripProgress, budget, budgetStatus, progressTitle, spendingEntries = [], view = "all" }) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage || i18n.language || "en";
  const mt = (key, values) => getMyTripText(language, key, values);
  const [isTallyOpen, setIsTallyOpen] = useState(view === "tally");
  const isStandaloneTally = view === "tally";

  useEffect(() => {
    setIsTallyOpen(view === "tally");
  }, [view]);

  // normalize to avoid crashes
  const normalized = useMemo(() => {
    const isObj = budget && typeof budget === "object" && !Array.isArray(budget);
    const total = Number(isObj ? budget.total ?? 0 : budget ?? 0);
    const spent = Number(isObj ? budget.spent ?? 0 : budgetStatus?.spent ?? 0);
    const currency = isObj ? String(budget.currency || "USD") : "USD";

    const remaining =
      budgetStatus && budgetStatus.remaining != null
        ? Number(budgetStatus.remaining)
        : Math.max(0, total - spent);

    const pct =
      budgetStatus && budgetStatus.pct != null
        ? Number(budgetStatus.pct)
        : total > 0
        ? Math.min(100, Math.round((spent / total) * 100))
        : 0;

    const underOver =
      budgetStatus && budgetStatus.underOver
        ? String(budgetStatus.underOver)
        : spent <= total
        ? mt("underBudget")
        : mt("overBudget");

    return {
      total: Number.isFinite(total) ? total : 0,
      spent: Number.isFinite(spent) ? spent : 0,
      remaining: Number.isFinite(remaining) ? remaining : 0,
      pct: Number.isFinite(pct) ? pct : 0,
      underOver,
      currency,
    };
  }, [budget, budgetStatus, language]);

  const normalizedEntries = useMemo(
    () =>
      (Array.isArray(spendingEntries) ? spendingEntries : []).map((entry, index) => ({
        id: entry?.id || `spending-${index}`,
        description: translateMyTripValue(language, String(entry?.description || mt("noDescription"))),
        amount: Number(entry?.amount || 0),
        currency: entry?.currency || normalized.currency,
        category: entry?.category || null,
      })),
    [language, spendingEntries, normalized.currency]
  );

  const safeTripProgress = Number.isFinite(Number(tripProgress)) ? Number(tripProgress) : 0;
  const safeBudgetProgress = Number.isFinite(Number(normalized.pct)) ? Number(normalized.pct) : 0;

  return (
    <>
      {isTallyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={mt("tripSpendingTally")}
          onMouseDown={() => setIsTallyOpen(false)}
          style={{
            position: isStandaloneTally ? "relative" : "fixed",
            inset: isStandaloneTally ? "auto" : 0,
            background: isStandaloneTally ? "transparent" : "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
            zIndex: isStandaloneTally ? "auto" : 1000,
          }}
        >
          <div
            onMouseDown={(event) => event.stopPropagation()}
            style={{
              width: isStandaloneTally ? "100%" : "min(560px, 100%)",
              maxHeight: isStandaloneTally ? "none" : "80vh",
              overflow: "hidden",
              borderRadius: 18,
              border: "1px solid var(--theme-border)",
              background: "var(--theme-surface)",
              boxShadow: "var(--theme-shadow)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "18px 20px", borderBottom: "1px solid var(--theme-border)" }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 900, color: "var(--theme-text)" }}>{mt("tally")}</div>
                <div style={{ ...S.muted, marginTop: 4 }}>{mt("tripSpendingDescriptionsAndAmounts")}</div>
              </div>
              <button
                type="button"
                onClick={() => setIsTallyOpen(false)}
                style={{
                  border: "1px solid var(--theme-border)",
                  background: "var(--theme-surface-strong)",
                  color: "var(--theme-text)",
                  borderRadius: 10,
                  padding: "8px 12px",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                {mt("close")}
              </button>
            </div>

            <div style={{ padding: 20, maxHeight: "calc(80vh - 88px)", overflowY: "auto" }}>
              {normalizedEntries.length > 0 ? (
                normalizedEntries.map((entry) => (
                  <div
                    key={entry.id}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 14,
                      border: "1px solid var(--theme-border)",
                      background: "var(--theme-surface-strong)",
                      color: "var(--theme-text)",
                      fontSize: 14,
                    }}
                  >
                    {entry.category ? `${getMyTripSpendingBucketLabel(language, entry.category)} | ` : ""}{entry.description} | {entry.currency} {entry.amount.toFixed(2)}
                  </div>
                ))
              ) : (
                <div style={S.muted}>{mt("noSpendingEntriesRecordedYet")}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {view === "all" && <div style={S.card}>
        <h2 style={S.h2}>{mt("progressAnalytics")}</h2>
        <div style={S.muted}>{mt("tripProgressBudgetProgressMilestones")}</div>
      </div>}

      {view !== "tally" && <div style={view === "all" ? S.grid2 : { display: "block" }}>
        {(view === "all" || view === "progress") && <div style={S.card}>
          <h2 style={S.h2}>{progressTitle || mt("tripProgress")}</h2>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 10,
            }}
          >
            <div style={S.muted}>{mt("keepMakingProgressAlongTheWay")}</div>
            <span style={{ ...S.pill, fontWeight: 900 }}>{safeTripProgress}%</span>
          </div>
          <div style={{ height: 12, borderRadius: 999, background: "var(--theme-surface-strong)", overflow: "hidden", border: "1px solid var(--theme-border)" }}>
            <div style={{ width: `${safeTripProgress}%`, height: "100%", background: "linear-gradient(90deg, var(--theme-accent), var(--theme-accent-strong))" }} />
          </div>
        </div>}

        {(view === "all" || view === "budget") && <div style={S.card}>
          <h2 style={S.h2}>{mt("smartBudgetTracker")}</h2>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 10,
            }}
          >
            <div style={S.muted}>{normalized.underOver}</div>
            <span style={{ ...S.pill, fontWeight: 900 }}>{safeBudgetProgress}%</span>
          </div>
          <div style={{ height: 12, borderRadius: 999, background: "var(--theme-surface-strong)", overflow: "hidden", border: "1px solid var(--theme-border)" }}>
            <div style={{ width: `${safeBudgetProgress}%`, height: "100%", background: "linear-gradient(90deg, var(--theme-accent-strong), var(--theme-accent))" }} />
          </div>

          <div style={{ ...S.row, marginTop: 12 }}>
            <span style={S.pill}>{mt("spent")}: ${normalized.spent}</span>
            <span style={S.pill}>{mt("total")}: ${normalized.total}</span>
            <span style={S.pill}>{mt("remaining")}: ${normalized.remaining}</span>
          </div>

          <div style={{ marginTop: 10 }}>
            <button
              type="button"
              onClick={() => setIsTallyOpen(true)}
              style={{
                marginTop: 12,
                border: "1px solid var(--theme-border)",
                background: "linear-gradient(90deg, var(--theme-accent), var(--theme-accent-strong))",
                color: "#ffffff",
                borderRadius: 10,
                padding: "10px 14px",
                cursor: "pointer",
                fontWeight: 800,
              }}
            >
              {mt("tally")}
            </button>
          </div>
        </div>}
      </div>}
    </>
  );
}
