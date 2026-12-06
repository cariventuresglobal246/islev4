import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { normalizeEntityLanguage, translateRows, translateUiCopy } from "./entityI18nHelpers.js";
import { BarChart3, BedDouble, Building2, Compass, Landmark, TentTree } from "lucide-react";
import ActivitiesProvider from "./ActivitiesProvider.jsx";

const T = {
  surface: "var(--theme-surface)",
  surfaceStrong: "var(--theme-surface-strong)",
  text: "var(--theme-text)",
  textMuted: "var(--theme-text-muted)",
  border: "var(--theme-border)",
  accent: "var(--theme-accent)",
  accentSoft: "var(--theme-accent-soft)",
  shadow: "var(--theme-shadow)",
};

const normalizeChoice = (value) => String(value || "").trim().toLowerCase();
const SALE_STYLE_ACCOMMODATION_TYPES = new Set(["realtor", "for sale"]);
const GOVERNMENT_UI = {
  accommodationProvider: "Accommodation Provider",
  activitiesProvider: "Activities Provider",
  government: "Government",
  entity: "Entity",
  areaNotListed: "Area not listed",
  activities: "Activities",
  bookings: "Bookings",
  listings: "Listings",
  propertySold: "Property Sold",
  landSold: "Land Sold",
  unableToLoadDirectory: "Unable to load the entity directory right now.",
  entityDirectory: "Entity Directory",
  directoryDescription:
    "Government can review every tourism entity profile here, along with the challenge, listing, activity, booking, and sales counts tied to each one.",
  totalEntities: "Total Entities",
  accommodations: "Accommodations",
  loadingDirectory: "Loading directory...",
  noEntityProfiles: "No Entity Profiles",
  noEntityProfilesDescription: "No entity profiles are available yet.",
  unnamedEntity: "Unnamed Entity",
  profile: "Profile",
  contact: "Contact",
  email: "Email",
  phone: "Phone",
  coverage: "Coverage",
  website: "Website",
  notListed: "Not listed",
  sectorAnalytics: "Sector Analytics",
  analyticsDescription:
    "These totals are aggregated from entity profiles, accommodation listings and bookings, and activity inventories and bookings.",
  loadingAnalytics: "Loading analytics...",
  profiles: "Profiles",
  coverageAreas: "Coverage Areas",
  noAreaData: "No area data available yet.",
  entities: "entities",
};

const CardTitle = ({ icon: Icon, label, S }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
    <div
      style={{
        width: 32,
        height: 32,
        borderRadius: 10,
        border: `1px solid ${T.border}`,
        background: T.accentSoft,
        color: T.accent,
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
      }}
    >
      <Icon size={16} />
    </div>
    <h2 style={{ ...S.h2, margin: 0 }}>{label}</h2>
  </div>
);

const StatCard = ({ S, icon: Icon, title, value }) => (
  <div style={S.card}>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: 10,
          border: `1px solid ${T.border}`,
          background: T.accentSoft,
          color: T.accent,
          display: "grid",
          placeItems: "center",
        }}
      >
        <Icon size={14} />
      </div>
      <div style={S.muted}>{title}</div>
    </div>
    <div style={{ fontSize: 22, fontWeight: 900, marginTop: 10, color: T.text }}>{value}</div>
  </div>
);

const formatEntityTypeLabel = (profile, ui) => {
  const type = normalizeChoice(profile?.entity_type);
  if (type === "accommodation") return ui.accommodationProvider;
  if (type === "activities") return ui.activitiesProvider;
  if (type === "government") return ui.government;
  return profile?.entity_type || ui.entity;
};

const isRealtorAccommodation = (profile) =>
  normalizeChoice(profile?.entity_type) === "accommodation" &&
  SALE_STYLE_ACCOMMODATION_TYPES.has(normalizeChoice(profile?.accommodation_type));

const getCoverageLabel = (profile, ui) => {
  const type = normalizeChoice(profile?.entity_type);
  if (type === "government") {
    return profile?.government_area || profile?.office_location || profile?.address || ui.areaNotListed;
  }
  if (type === "activities") {
    return profile?.operating_area || profile?.activity_category || profile?.address || ui.areaNotListed;
  }
  return profile?.address || profile?.operating_area || ui.areaNotListed;
};

const getMetricBadges = (profile, ui) => {
  const type = normalizeChoice(profile?.entity_type);

  if (type === "activities") {
    return [
      { label: ui.activities, value: profile?.activity_count ?? 0 },
      { label: ui.bookings, value: profile?.booking_count ?? 0 },
    ];
  }

  if (type === "accommodation") {
    if (isRealtorAccommodation(profile)) {
      return [
        { label: ui.listings, value: profile?.listing_count ?? 0 },
        { label: ui.propertySold, value: profile?.property_sold_count ?? 0 },
        { label: ui.landSold, value: profile?.land_sold_count ?? 0 },
      ];
    }

    return [
      { label: ui.listings, value: profile?.listing_count ?? 0 },
      { label: ui.bookings, value: profile?.booking_count ?? 0 },
    ];
  }

  return [];
};

export default function Government({ fetchAPI, user, activeTab, S, entityLanguage }) {
  const { i18n } = useTranslation();
  const normalizedLanguage = normalizeEntityLanguage(entityLanguage || i18n.resolvedLanguage || i18n.language);
  const [ui, setUi] = useState(GOVERNMENT_UI);
  const [directoryRows, setDirectoryRows] = useState([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadUi = async () => {
      const nextUi = await translateUiCopy(GOVERNMENT_UI, normalizedLanguage, { localOnly: true });
      if (!cancelled) setUi(nextUi);
    };

    loadUi();
    return () => {
      cancelled = true;
    };
  }, [normalizedLanguage]);

  useEffect(() => {
    if (!user || !["Directory", "Analytics"].includes(activeTab)) return;

    let cancelled = false;

    const loadDirectory = async () => {
      setDirectoryLoading(true);
      setDirectoryError("");

      const rows = await fetchAPI("/entity_profiles/directory");
      if (cancelled) return;

      if (Array.isArray(rows)) {
        const translatedRows = await translateRows(rows, normalizedLanguage, {
          fields: ["entity_type", "accommodation_type", "government_area", "office_location", "address", "operating_area", "activity_category"],
          localOnly: true,
        });
        if (cancelled) return;
        setDirectoryRows(translatedRows);
      } else {
        setDirectoryRows([]);
        if (rows === null) {
          setDirectoryError(ui.unableToLoadDirectory);
        }
      }

      setDirectoryLoading(false);
    };

    loadDirectory();

    return () => {
      cancelled = true;
    };
  }, [activeTab, fetchAPI, normalizedLanguage, ui.unableToLoadDirectory, user]);

  const analytics = useMemo(() => {
    return directoryRows.reduce(
      (summary, profile) => {
        const type = normalizeChoice(profile?.entity_type);

        summary.total_entities += 1;
        summary.total_listings += Number(profile?.listing_count) || 0;
        summary.total_activities += Number(profile?.activity_count) || 0;
        summary.total_bookings += Number(profile?.booking_count) || 0;
        summary.total_property_sold += Number(profile?.property_sold_count) || 0;
        summary.total_land_sold += Number(profile?.land_sold_count) || 0;

        if (type === "accommodation") summary.accommodation_entities += 1;
        if (type === "activities") summary.activities_entities += 1;
        if (type === "government") summary.government_entities += 1;

        return summary;
      },
      {
        total_entities: 0,
        accommodation_entities: 0,
        activities_entities: 0,
        government_entities: 0,
        total_listings: 0,
        total_activities: 0,
        total_bookings: 0,
        total_property_sold: 0,
        total_land_sold: 0,
      }
    );
  }, [directoryRows]);

  const areaBreakdown = useMemo(() => {
    const counts = new Map();

    directoryRows.forEach((profile) => {
      const label = getCoverageLabel(profile, ui);
      counts.set(label, (counts.get(label) || 0) + 1);
    });

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [directoryRows, ui]);

  if (activeTab === "Challenges") {
    return (
      <ActivitiesProvider
        key={`government-challenges-${normalizedLanguage}`}
        fetchAPI={fetchAPI}
        user={user}
        activeTab="Challenges"
        S={S}
        entityLanguage={normalizedLanguage}
      />
    );
  }

  if (activeTab === "Directory") {
    return (
      <>
        <div style={S.card}>
          <CardTitle icon={Building2} label={ui.entityDirectory} S={S} />
          <div style={{ ...S.muted, marginBottom: 14 }}>
            {ui.directoryDescription}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
            }}
          >
            <StatCard S={S} icon={Building2} title={ui.totalEntities} value={analytics.total_entities} />
            <StatCard S={S} icon={BedDouble} title={ui.accommodations} value={analytics.accommodation_entities} />
            <StatCard S={S} icon={TentTree} title={ui.activities} value={analytics.activities_entities} />
            <StatCard S={S} icon={Landmark} title={ui.government} value={analytics.government_entities} />
          </div>
        </div>

        {directoryError ? <div style={S.alert}>{directoryError}</div> : null}
        {directoryLoading ? <div style={{ ...S.card, color: T.text }}>{ui.loadingDirectory}</div> : null}

        {!directoryLoading && directoryRows.length === 0 ? (
          <div style={{ ...S.card, color: T.text }}>
            <CardTitle icon={Compass} label={ui.noEntityProfiles} S={S} />
            <div style={S.muted}>{ui.noEntityProfilesDescription}</div>
          </div>
        ) : null}

        {!directoryLoading ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: 14,
            }}
          >
            {directoryRows.map((profile) => {
              const metricBadges = getMetricBadges(profile, ui);

              return (
                <div key={profile.id} style={S.card}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontSize: 18, fontWeight: 900, color: T.text }}>
                        {profile.company_name || ui.unnamedEntity}
                      </div>
                      <div style={{ ...S.muted, marginTop: 4 }}>{formatEntityTypeLabel(profile, ui)}</div>
                    </div>
                    <div style={S.pill}>{profile.accommodation_type || profile.activity_category || ui.profile}</div>
                  </div>

                  <div style={{ display: "grid", gap: 6, marginTop: 14, color: T.text }}>
                    <div>
                      <b>{ui.contact}:</b> {profile.contact_name || ui.notListed}
                    </div>
                    <div>
                      <b>{ui.email}:</b> {profile.business_email || ui.notListed}
                    </div>
                    <div>
                      <b>{ui.phone}:</b> {profile.phone || ui.notListed}
                    </div>
                    <div>
                      <b>{ui.coverage}:</b> {getCoverageLabel(profile, ui)}
                    </div>
                    {profile.website ? (
                      <div>
                        <b>{ui.website}:</b> {profile.website}
                      </div>
                    ) : null}
                  </div>

                  {metricBadges.length > 0 ? (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                      {metricBadges.map((metric) => (
                        <div key={`${profile.id}-${metric.label}`} style={S.pill}>
                          {metric.label}: {metric.value}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </>
    );
  }

  if (activeTab === "Analytics") {
    return (
      <>
        <div style={S.card}>
          <CardTitle icon={BarChart3} label={ui.sectorAnalytics} S={S} />
          <div style={{ ...S.muted, marginBottom: 14 }}>
            {ui.analyticsDescription}
          </div>
          {directoryError ? <div style={S.alert}>{directoryError}</div> : null}
          {directoryLoading ? <div style={S.muted}>{ui.loadingAnalytics}</div> : null}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
            }}
          >
            <StatCard S={S} icon={Building2} title={ui.profiles} value={analytics.total_entities} />
            <StatCard S={S} icon={BedDouble} title={ui.listings} value={analytics.total_listings} />
            <StatCard S={S} icon={TentTree} title={ui.activities} value={analytics.total_activities} />
            <StatCard S={S} icon={Compass} title={ui.bookings} value={analytics.total_bookings} />
            <StatCard S={S} icon={Landmark} title={ui.propertySold} value={analytics.total_property_sold} />
            <StatCard S={S} icon={Landmark} title={ui.landSold} value={analytics.total_land_sold} />
          </div>
        </div>

        <div style={S.card}>
          <CardTitle icon={Landmark} label={ui.coverageAreas} S={S} />
          {areaBreakdown.length === 0 ? (
            <div style={S.muted}>{ui.noAreaData}</div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {areaBreakdown.map(([label, count]) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: 12,
                    borderRadius: 12,
                    border: `1px solid ${T.border}`,
                    background: T.surfaceStrong,
                    color: T.text,
                  }}
                >
                  <div>{label}</div>
                  <div style={S.pill}>{count} {ui.entities}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </>
    );
  }

  return null;
}
