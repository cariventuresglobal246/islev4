import React from "react";

const SKELETON_KEYFRAMES = `
@keyframes tourism-skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
`;

const shimmerStyle = {
  backgroundImage:
    "linear-gradient(90deg, rgba(148,163,184,0.14) 0%, rgba(226,232,240,0.55) 50%, rgba(148,163,184,0.14) 100%)",
  backgroundSize: "200% 100%",
  animation: "tourism-skeleton-shimmer 1.35s ease-in-out infinite",
};

const getCardStyle = (S) => ({
  borderRadius: 18,
  border: "1px solid rgba(148,163,184,0.18)",
  background: "#ffffff",
  padding: 16,
  ...(S?.card || {}),
});

function SkeletonStyles() {
  return <style>{SKELETON_KEYFRAMES}</style>;
}

export function TourismSkeletonBlock({
  width = "100%",
  height = 12,
  radius = 999,
  style = {},
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        width,
        height,
        borderRadius: radius,
        ...shimmerStyle,
        ...style,
      }}
    />
  );
}

function SkeletonCard({ S, children, style = {} }) {
  return <div style={{ ...getCardStyle(S), ...style }}>{children}</div>;
}

export function TourismListSkeleton({ S, cards = 3, inline = false }) {
  const content = (
    <div style={{ display: "grid", gap: 14 }}>
      {Array.from({ length: cards }).map((_, index) => (
        <div
          key={`tourism-list-skeleton-${index}`}
          style={{
            border: "1px solid rgba(148,163,184,0.18)",
            borderRadius: 16,
            padding: 14,
            display: "grid",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", gap: 14 }}>
            <TourismSkeletonBlock width={92} height={92} radius={16} />
            <div style={{ flex: 1, display: "grid", gap: 10 }}>
              <TourismSkeletonBlock width="52%" height={16} />
              <TourismSkeletonBlock width="88%" height={12} />
              <TourismSkeletonBlock width="64%" height={12} />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                <TourismSkeletonBlock width={72} height={24} />
                <TourismSkeletonBlock width={84} height={24} />
                <TourismSkeletonBlock width={96} height={24} />
              </div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <TourismSkeletonBlock width={76} height={24} />
              <TourismSkeletonBlock width={118} height={24} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <TourismSkeletonBlock width={88} height={36} radius={12} />
              <TourismSkeletonBlock width={102} height={36} radius={12} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <SkeletonStyles />
      {inline ? content : <SkeletonCard S={S}>{content}</SkeletonCard>}
    </>
  );
}

export function TourismTableSkeleton({ S, rows = 4, columns = 3, inline = false }) {
  const content = (
    <div style={{ display: "grid", gap: 10 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gap: 10,
        }}
      >
        {Array.from({ length: columns }).map((_, index) => (
          <TourismSkeletonBlock key={`table-head-${index}`} width="70%" height={12} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={`table-row-${rowIndex}`}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gap: 10,
            padding: "10px 0",
            borderTop: "1px solid rgba(148,163,184,0.12)",
          }}
        >
          {Array.from({ length: columns }).map((_, colIndex) => (
            <TourismSkeletonBlock
              key={`table-row-${rowIndex}-col-${colIndex}`}
              width={colIndex === 1 ? "88%" : "62%"}
              height={14}
            />
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <SkeletonStyles />
      {inline ? content : <SkeletonCard S={S}>{content}</SkeletonCard>}
    </>
  );
}

export function TourismTaskListSkeleton({ S, rows = 4, inline = false }) {
  const content = (
    <div style={{ display: "grid", gap: 12 }}>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={`task-skeleton-${index}`}
          style={{
            border: "1px solid rgba(148,163,184,0.18)",
            borderRadius: 14,
            padding: 14,
            display: "grid",
            gap: 10,
          }}
        >
          <TourismSkeletonBlock width="46%" height={16} />
          <TourismSkeletonBlock width="86%" height={12} />
          <TourismSkeletonBlock width="72%" height={12} />
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <TourismSkeletonBlock width={132} height={34} radius={12} />
            <TourismSkeletonBlock width={112} height={34} radius={12} />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <SkeletonStyles />
      {inline ? content : <SkeletonCard S={S}>{content}</SkeletonCard>}
    </>
  );
}

export function TourismMyTripSkeleton({ S }) {
  return (
    <>
      <SkeletonStyles />
      <div style={{ display: "grid", gap: 16 }}>
        <SkeletonCard S={S}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 220, display: "grid", gap: 10 }}>
              <TourismSkeletonBlock width="32%" height={18} />
              <TourismSkeletonBlock width="54%" height={14} />
            </div>
            <TourismSkeletonBlock width={184} height={40} radius={12} />
          </div>
        </SkeletonCard>

        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          <SkeletonCard S={S}>
            <TourismSkeletonBlock width="42%" height={16} />
            <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
              <TourismSkeletonBlock width="100%" height={14} />
              <TourismSkeletonBlock width="100%" height={14} />
              <TourismSkeletonBlock width="78%" height={14} />
            </div>
          </SkeletonCard>
          <SkeletonCard S={S}>
            <TourismSkeletonBlock width="54%" height={16} />
            <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
              <TourismSkeletonBlock width="100%" height={14} />
              <TourismSkeletonBlock width="100%" height={14} />
              <TourismSkeletonBlock width="70%" height={14} />
            </div>
          </SkeletonCard>
        </div>

        <SkeletonCard S={S}>
          <TourismSkeletonBlock width="26%" height={16} />
          <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
            <TourismSkeletonBlock width="100%" height={14} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 8 }}>
              {Array.from({ length: 35 }).map((_, index) => (
                <TourismSkeletonBlock key={`calendar-cell-${index}`} width="100%" height={54} radius={14} />
              ))}
            </div>
          </div>
        </SkeletonCard>

        <SkeletonCard S={S}>
          <TourismSkeletonBlock width="28%" height={16} />
          <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
            <TourismSkeletonBlock width="44%" height={16} />
            <TourismSkeletonBlock width="74%" height={12} />
          </div>
        </SkeletonCard>

        <SkeletonCard S={S}>
          <TourismSkeletonBlock width="22%" height={16} />
        </SkeletonCard>

        <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          {Array.from({ length: 4 }).map((_, colIndex) => (
            <SkeletonCard key={`kanban-col-${colIndex}`} S={S}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <TourismSkeletonBlock width="48%" height={16} />
                <TourismSkeletonBlock width={36} height={24} />
              </div>
              <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
                {Array.from({ length: 2 }).map((__, cardIndex) => (
                  <div
                    key={`kanban-card-${colIndex}-${cardIndex}`}
                    style={{
                      border: "1px solid rgba(148,163,184,0.18)",
                      borderRadius: 14,
                      padding: 12,
                      display: "grid",
                      gap: 10,
                    }}
                  >
                    <TourismSkeletonBlock width="64%" height={14} />
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <TourismSkeletonBlock width={64} height={22} />
                      <TourismSkeletonBlock width={78} height={22} />
                    </div>
                    <TourismSkeletonBlock width="100%" height={34} radius={12} />
                  </div>
                ))}
              </div>
            </SkeletonCard>
          ))}
        </div>
      </div>
    </>
  );
}

export function TourismCollaborationSkeleton({ S }) {
  return (
    <>
      <SkeletonStyles />
      <div style={{ display: "grid", gap: 16 }}>
        <SkeletonCard S={S}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 240, display: "grid", gap: 10 }}>
              <TourismSkeletonBlock width="34%" height={18} />
              <TourismSkeletonBlock width="56%" height={14} />
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <TourismSkeletonBlock width={120} height={40} radius={12} />
              <TourismSkeletonBlock width={112} height={40} radius={12} />
              <TourismSkeletonBlock width={136} height={40} radius={12} />
            </div>
          </div>
        </SkeletonCard>

        <SkeletonCard S={S}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={{ display: "grid", gap: 10, minWidth: 220 }}>
              <TourismSkeletonBlock width="42%" height={16} />
              <TourismSkeletonBlock width="58%" height={12} />
            </div>
            <TourismSkeletonBlock width={74} height={28} />
          </div>
          <div style={{ marginTop: 14 }}>
            <TourismSkeletonBlock width="100%" height={40} radius={12} />
          </div>
          <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={`group-challenge-skeleton-${index}`}
                style={{
                  border: "1px solid rgba(148,163,184,0.18)",
                  borderRadius: 14,
                  padding: 14,
                  display: "grid",
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  <div style={{ flex: 1, display: "grid", gap: 8 }}>
                    <TourismSkeletonBlock width="46%" height={16} />
                    <TourismSkeletonBlock width="62%" height={12} />
                  </div>
                  <TourismSkeletonBlock width={72} height={24} />
                </div>
                <TourismSkeletonBlock width="92%" height={12} />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <TourismSkeletonBlock width={118} height={24} />
                  <TourismSkeletonBlock width={92} height={36} radius={12} />
                  <TourismSkeletonBlock width={88} height={36} radius={12} />
                </div>
              </div>
            ))}
          </div>
        </SkeletonCard>

        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
          <SkeletonCard S={S}>
            <TourismSkeletonBlock width="40%" height={16} />
            <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={`shared-skeleton-${index}`}
                  style={{
                    border: "1px solid rgba(148,163,184,0.18)",
                    borderRadius: 14,
                    padding: 12,
                    display: "grid",
                    gap: 8,
                  }}
                >
                  <TourismSkeletonBlock width="58%" height={14} />
                  <TourismSkeletonBlock width="82%" height={12} />
                  <TourismSkeletonBlock width="68%" height={12} />
                </div>
              ))}
            </div>
          </SkeletonCard>

          <SkeletonCard S={S}>
            <TourismSkeletonBlock width="34%" height={16} />
            <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
              {Array.from({ length: 2 }).map((_, index) => (
                <div
                  key={`decision-skeleton-${index}`}
                  style={{
                    border: "1px solid rgba(148,163,184,0.18)",
                    borderRadius: 14,
                    padding: 12,
                    display: "grid",
                    gap: 10,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <TourismSkeletonBlock width="56%" height={14} />
                    <TourismSkeletonBlock width={74} height={24} />
                  </div>
                  <TourismSkeletonBlock width="100%" height={46} radius={12} />
                  <TourismSkeletonBlock width="100%" height={46} radius={12} />
                </div>
              ))}
            </div>
          </SkeletonCard>
        </div>

        <SkeletonCard S={S}>
          <TourismSkeletonBlock width="24%" height={16} />
          <div style={{ marginTop: 14, display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            <TourismSkeletonBlock width="100%" height={180} radius={16} />
            <TourismSkeletonBlock width="100%" height={180} radius={16} />
          </div>
          <div style={{ marginTop: 14 }}>
            <TourismTableSkeleton S={S} rows={4} columns={4} inline />
          </div>
        </SkeletonCard>
      </div>
    </>
  );
}
