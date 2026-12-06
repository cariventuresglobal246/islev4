import React from 'react';

const labelForCategory = (category) => ({
  food: 'Food',
  entertainment: 'Entertainment',
  beaches: 'Beaches',
  adventure: 'Adventure',
  tours: 'Tours',
}[category] || 'Tourism');

export default function TourismTipCard({ tip, category, onClose, onNext, onAddActivity, onAddGroupDecision, actionMessage = '', actionError = '', actionLoading = false }) {
  if (!tip) return null;
  const title = tip.attraction_name || tip.title || tip.name || 'Tourism tip';
  const location = tip.location || tip.location_name;
  const operatingHours = tip.operating_hours || tip.start_time;
  const price = tip.base_price || tip.price;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', display: 'grid', placeItems: 'center', zIndex: 3000, padding: 16 }} onClick={onClose} role="presentation">
      <div style={{ width: 'min(820px, 96vw)', borderRadius: 14, background: '#fff', border: '1px solid #e5e7eb', boxShadow: '0 20px 60px rgba(15,23,42,0.25)', overflow: 'hidden' }} onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="Tourism tip">
        <div style={{ padding: 12, borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, background: '#f8fafc' }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>✦ Tip - {labelForCategory(category)}</div>
        </div>
        <div style={{ padding: 12 }}>
          {actionError ? <div style={{ fontSize: 13, color: '#b91c1c', fontWeight: 700 }}>{actionError}</div> : actionMessage ? <div style={{ fontSize: 13, color: '#16a34a', fontWeight: 800 }}>{actionMessage}</div> : <><h4 style={{ fontSize: 16, fontWeight: 900, margin: 0, color: '#0f172a' }}>{title}</h4>
            <div style={{ marginTop: 6, fontSize: 12, color: '#475569', lineHeight: 1.35 }}>
              {location ? <>⌖ {location}</> : <span>No location provided</span>}
              {operatingHours ? <> &nbsp;• ◷ {operatingHours}</> : null}
              {price ? <> &nbsp;• <span style={{ color: '#16a34a', fontWeight: 700 }}>${price}</span></> : null}
            </div>
            {tip.description || tip.short_description ? <div style={{ marginTop: 10, fontSize: 13, color: '#0f172a', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>{tip.description || tip.short_description}</div> : null}
            {tip.festivals || tip.highlights ? <div style={{ marginTop: 10, fontSize: 12, color: '#475569' }}><strong>{tip.festivals ? 'Festivals' : 'Highlights'}:</strong> {tip.festivals || tip.highlights}</div> : null}</>}
        </div>
        <div style={{ padding: 12, borderTop: '1px solid #e5e7eb', display: 'flex', flexWrap: 'nowrap', gap: 8, justifyContent: 'center', overflowX: 'auto', background: '#f8fafc' }}>
          {location ? <button type="button" disabled={actionLoading} onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${title} ${location}`)}`, '_blank', 'noopener,noreferrer')} style={{ padding: '8px 10px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>Open Map</button> : null}
          <button type="button" disabled={actionLoading} onClick={onAddActivity} style={{ padding: '8px 10px', border: '1px solid #cbd5e1', background: '#fff', color: '#334155', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>Add Activity</button>
          <button type="button" disabled={actionLoading} onClick={onAddGroupDecision} style={{ padding: '8px 10px', border: '1px solid #cbd5e1', background: '#fff', color: '#334155', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>Add Group Decision</button>
          <button type="button" disabled={actionLoading} onClick={onNext} style={{ padding: '8px 10px', border: '1px solid #16a34a', background: '#16a34a', color: '#fff', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>Next Tip</button>
        </div>
      </div>
    </div>
  );
}
