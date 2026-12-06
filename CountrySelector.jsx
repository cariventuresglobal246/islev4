import React from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { normalizeRuntimeLanguage, translateRuntimeText } from "./touristtabs/runtimeTranslate";

const CARIBBEAN_COUNTRIES = [
  { name: "Barbados", key: "barbados", nickname: "Bajan", nationality: "Barbadian", flagUrl: "https://flagcdn.com/w320/bb.png", region: "independent" },
  { name: "Jamaica", key: "jamaica", nickname: "Jamaican", nationality: "Jamaican", flagUrl: "https://flagcdn.com/w320/jm.png", region: "independent" },
  { name: "Trinidad & Tobago", key: "trinidad", nickname: "Trinbagonian", nationality: "Trinbagonian", flagUrl: "https://flagcdn.com/w320/tt.png", region: "independent" },
  { name: "Bahamas", key: "bahamas", nickname: "Bahamian", nationality: "Bahamian", flagUrl: "https://flagcdn.com/w320/bs.png", region: "independent" },
  { name: "Belize", key: "belize", nickname: "Belizean", nationality: "Belizean", flagUrl: "https://flagcdn.com/w320/bz.png", region: "independent" },
  { name: "Guyana", key: "guyana", nickname: "Guyanese", nationality: "Guyanese", flagUrl: "https://flagcdn.com/w320/gy.png", region: "independent" },
  { name: "Suriname", key: "suriname", nickname: "Surinamese", nationality: "Surinamese", flagUrl: "https://flagcdn.com/w320/sr.png", region: "independent" },
  { name: "Saint Lucia", key: "saint_lucia", nickname: "Lucian", nationality: "Lucian", flagUrl: "https://flagcdn.com/w320/lc.png", region: "independent" },
  { name: "Grenada", key: "grenada", nickname: "Grenadian", nationality: "Grenadian", flagUrl: "https://flagcdn.com/w320/gd.png", region: "independent" },
  { name: "Antigua & Barbuda", key: "antigua", nickname: "Antiguan", nationality: "Antiguan and Barbudan", flagUrl: "https://flagcdn.com/w320/ag.png", region: "independent" },
  { name: "Dominica", key: "dominica", nickname: "Dominican", nationality: "Dominican", flagUrl: "https://flagcdn.com/w320/dm.png", region: "independent" },
  { name: "Saint Vincent", key: "saint_vincent", nickname: "Vincentian", nationality: "Vincentian", flagUrl: "https://flagcdn.com/w320/vc.png", region: "independent" },
  { name: "Saint Kitts & Nevis", key: "saint_kitts", nickname: "Kittitian or Nevisian", nationality: "Kittitian or Nevisian", flagUrl: "https://flagcdn.com/w320/kn.png", region: "independent" },
  { name: "Cuba", key: "cuba", nickname: "Cuban", nationality: "Cuban", flagUrl: "https://flagcdn.com/w320/cu.png", region: "independent" },
  { name: "Haiti", key: "haiti", nickname: "Haitian", nationality: "Haitian", flagUrl: "https://flagcdn.com/w320/ht.png", region: "independent" },
  { name: "Dominican Republic", key: "dominican_republic", nickname: "Dominican", nationality: "Dominican", flagUrl: "https://flagcdn.com/w320/do.png", region: "independent" },

  // Dutch Caribbean
  { name: "Aruba", key: "aruba", nickname: "Aruban", nationality: "Aruban", flagUrl: "https://flagcdn.com/w320/aw.png", region: "dutch" },
  { name: "Curacao", key: "curacao", nickname: "Curacaoan", nationality: "Curacaoan", flagUrl: "https://flagcdn.com/w320/cw.png", region: "dutch" },
  { name: "Sint Maarten", key: "sint_maarten", nickname: "Sint Maartener", nationality: "Sint Maartener", flagUrl: "https://flagcdn.com/w320/sx.png", region: "dutch" },
  { name: "Bonaire", key: "bonaire", nickname: "Bonairian", nationality: "Bonairian", flagUrl: "https://flagcdn.com/w320/bq.png", region: "dutch" },
  { name: "Saba", key: "saba", nickname: "Saban", nationality: "Saban", flagUrl: "https://flagcdn.com/w320/bq.png", region: "dutch" },
  { name: "Sint Eustatius", key: "sint_eustatius", nickname: "Statian", nationality: "Statian", flagUrl: "https://flagcdn.com/w320/bq.png", region: "dutch" },

  // French Caribbean
  { name: "Martinique", key: "martinique", nickname: "Martiniquais", nationality: "Martiniquais", flagUrl: "https://flagcdn.com/w320/mq.png", region: "french" },
  { name: "Guadeloupe", key: "guadeloupe", nickname: "Guadeloupean", nationality: "Guadeloupean", flagUrl: "https://flagcdn.com/w320/gp.png", region: "french" },
  { name: "Saint Martin", key: "saint_martin", nickname: "Saint-Martinois", nationality: "Saint-Martinois", flagUrl: "https://flagcdn.com/w320/mf.png", region: "french" },
  { name: "Saint Barthelemy", key: "saint_barthelemy", nickname: "Barth", nationality: "Barth", flagUrl: "https://flagcdn.com/w320/bl.png", region: "french" },
  { name: "French Guiana", key: "french_guiana", nickname: "Guyanese", nationality: "French Guianese", flagUrl: "https://flagcdn.com/w320/gf.png", region: "french" },

  // Other Caribbean territories
  { name: "Puerto Rico", key: "puerto_rico", nickname: "Puerto Rican", nationality: "Puerto Rican", flagUrl: "https://flagcdn.com/w320/pr.png", region: "territories" },
  { name: "US Virgin Islands", key: "us_virgin_islands", nickname: "Virgin Islander", nationality: "Virgin Islander", flagUrl: "https://flagcdn.com/w320/vi.png", region: "territories" },
  { name: "British Virgin Islands", key: "british_virgin_islands", nickname: "Virgin Islander", nationality: "Virgin Islander", flagUrl: "https://flagcdn.com/w320/vg.png", region: "territories" },
  { name: "Cayman Islands", key: "cayman_islands", nickname: "Caymanian", nationality: "Caymanian", flagUrl: "https://flagcdn.com/w320/ky.png", region: "territories" },
  { name: "Turks & Caicos", key: "turks_caicos", nickname: "Turks and Caicos Islander", nationality: "Turks and Caicos Islander", flagUrl: "https://flagcdn.com/w320/tc.png", region: "territories" },
  { name: "Montserrat", key: "montserrat", nickname: "Montserratian", nationality: "Montserratian", flagUrl: "https://flagcdn.com/w320/ms.png", region: "territories" },
  { name: "Anguilla", key: "anguilla", nickname: "Anguillan", nationality: "Anguillan", flagUrl: "https://flagcdn.com/w320/ai.png", region: "territories" },
  { name: "Bermuda", key: "bermuda", nickname: "Bermudian", nationality: "Bermudian", flagUrl: "https://flagcdn.com/w320/bm.png", region: "territories" },
];

function CountryFlag({ flagUrl, size = 20, onClick, style = {} }) {
  return (
    <div
      onClick={onClick}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        background: `url(${flagUrl}) center/cover`,
        cursor: onClick ? "pointer" : "default",
        flexShrink: 0,
        boxShadow: "0 0 0 1px rgba(255,255,255,0.18)",
        ...style,
      }}
    />
  );
}

function CountrySelector({
  selectedCountry,
  setSelectedCountry,
  isOpen,
  setIsOpen,
}) {
  const { i18n } = useTranslation();
  const language = normalizeRuntimeLanguage(i18n.resolvedLanguage || i18n.language || "en");
  const [runtimeTextMap, setRuntimeTextMap] = React.useState({});

  React.useEffect(() => {
    let cancelled = false;
    if (language === "en") {
      setRuntimeTextMap({});
      return undefined;
    }

    const values = [
      "Choose your destination",
      "Select the country or territory you want to explore.",
      "Close",
      "Independent Caribbean",
      "Dutch Caribbean",
      "French Caribbean",
      "Other Territories",
      ...CARIBBEAN_COUNTRIES.map((country) => country.name),
    ];

    Promise.all(
      [...new Set(values)]
        .filter(Boolean)
        .map(async (value) => [value, await translateRuntimeText(value, language)])
    )
      .then((entries) => {
        if (cancelled) return;
        setRuntimeTextMap(Object.fromEntries(entries));
      })
      .catch(() => {
        if (!cancelled) setRuntimeTextMap({});
      });

    return () => {
      cancelled = true;
    };
  }, [language]);

  const rt = React.useCallback(
    (value) => {
      const rawValue = String(value || "");
      return runtimeTextMap[rawValue] || rawValue;
    },
    [runtimeTextMap]
  );
  const groupedCountries = {
    independent: CARIBBEAN_COUNTRIES.filter((country) => country.region === "independent"),
    dutch: CARIBBEAN_COUNTRIES.filter((country) => country.region === "dutch"),
    french: CARIBBEAN_COUNTRIES.filter((country) => country.region === "french"),
    territories: CARIBBEAN_COUNTRIES.filter((country) => country.region === "territories"),
  };

  const renderCountryGrid = (countries) => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
        gap: "12px",
      }}
    >
      {countries.map((country) => {
        const isActive = selectedCountry?.key === country.key;
        return (
          <button
            key={country.key}
            type="button"
            onClick={() => {
              setSelectedCountry(country);
              setIsOpen(false);
            }}
            style={{
              width: "100%",
              padding: "12px 10px",
              color: "#111111",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              borderRadius: "12px",
              border: isActive ? "1px solid rgba(37,99,235,0.95)" : "1px solid rgba(0,0,0,0.12)",
              background: isActive ? "rgba(219,234,254,1)" : "#ffffff",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              if (!isActive) e.currentTarget.style.background = "rgba(243,244,246,1)";
            }}
            onMouseLeave={(e) => {
              if (!isActive) e.currentTarget.style.background = "#ffffff";
            }}
          >
            <CountryFlag flagUrl={country.flagUrl} size={30} />
            <span style={{ fontSize: "13px", textAlign: "center", lineHeight: 1.2 }}>{rt(country.name)}</span>
          </button>
        );
      })}
    </div>
  );

  const renderSection = (title, countries) => (
    <div style={{ marginBottom: "20px" }}>
      <div
        style={{
          color: "rgba(17,17,17,0.72)",
          fontSize: "12px",
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          marginBottom: "10px",
        }}
      >
        {title}
      </div>
      {renderCountryGrid(countries)}
    </div>
  );

  const modal = (
    <div
      onClick={() => setIsOpen(false)}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        display: isOpen ? "flex" : "none",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        overflowY: "auto",
        zIndex: 2000,
      }}
    >
      <div
        data-i18n-skip="true"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#ffffff",
          border: "1px solid rgba(0,0,0,0.08)",
          borderRadius: "16px",
          padding: "20px",
          width: "min(960px, 96vw)",
          maxHeight: "82vh",
          overflowY: "auto",
          boxShadow: "0 16px 50px rgba(0,0,0,0.45)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <div>
            <div style={{ color: "#111111", fontSize: "20px", fontWeight: 700 }}>
              {rt("Choose your destination")}
            </div>
            <div style={{ color: "rgba(17,17,17,0.68)", fontSize: "13px", marginTop: "4px" }}>
              {rt("Select the country or territory you want to explore.")}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            style={{
              border: "1px solid rgba(0,0,0,0.12)",
              background: "#ffffff",
              color: "#111111",
              borderRadius: "10px",
              padding: "8px 12px",
              cursor: "pointer",
            }}
          >
            {rt("Close")}
          </button>
        </div>

        {renderSection(rt("Independent Caribbean"), groupedCountries.independent)}
        {renderSection(rt("Dutch Caribbean"), groupedCountries.dutch)}
        {renderSection(rt("French Caribbean"), groupedCountries.french)}
        {renderSection(rt("Other Territories"), groupedCountries.territories)}
      </div>
    </div>
  );

  return (
    <>
      <CountryFlag
        flagUrl={selectedCountry?.flagUrl}
        size={20}
        onClick={() => setIsOpen(!isOpen)}
        style={{ marginLeft: "10px" }}
      />
      {typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}

export { CARIBBEAN_COUNTRIES, CountryFlag };
export default CountrySelector;
