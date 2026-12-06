import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import FormattedResponseText from './FormattedResponseText';
import {
  ActivityDetailsModal,
  getStayListingLabel,
  getStayListingPriceLabel,
  getStayListingRatingLabel,
  HotelDetailsModal,
  PropertyDetailsModal,
} from './Baje.jsx';
import WhatsappPopUp from './WhatsappPopup';
import TourismTipCard from './TourismTipCard';
import VoiceLeisureComponent from './VoiceLeisureComponent';
import OrbBillsComponent from './OrbBillsComponent';
import { getActivityMapDestination } from './ActivityImageSlider';
import './voiceWorkflowPanel.css';

const activityTitle = (activity) => activity?.title || activity?.name || 'Activity';

const activityMeta = (activity) => [
  activity?.duration_text || (activity?.duration_minutes ? `${activity.duration_minutes} minutes` : null),
  activity?.base_price != null ? `${activity?.price_currency || activity?.currency || 'USD'} ${activity.base_price}` : null,
].filter(Boolean).join(' · ');

const cardStyle = { background: '#ffffff', borderRadius: 12, padding: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.10)', maxWidth: '100%' };
const formatMoney = (amount, currency = 'USD') => {
  const value = Number(amount);
  return Number.isFinite(value) && value > 0 ? new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value) : 'Contact for price';
};
const propertyLocation = (listing) => [listing?.neighborhood, listing?.city, listing?.country].filter(Boolean).join(', ');
const CARD_COUNTDOWN_SECONDS = 20;

export default function VoiceWorkflowPanel({ workflow, bookingDraft, country = 'Barbados', accessToken, onOnboardingChange, onOnboardingComplete, onTipAction, onActivityDecision, onBillDraftChange }) {
  const [draft, setDraft] = useState(bookingDraft || {});
  const [tripBudget, setTripBudget] = useState('');
  const [tripStartDate, setTripStartDate] = useState('');
  const [tripEndDate, setTripEndDate] = useState('');
  const [tripStay, setTripStay] = useState('');
  const [tripInterests, setTripInterests] = useState([]);
  const [tripBucket, setTripBucket] = useState(null);
  const [tripStep, setTripStep] = useState(1);
  const [countdown, setCountdown] = useState(CARD_COUNTDOWN_SECONDS);
  const [viewingProperty, setViewingProperty] = useState(null);
  const [contactProperty, setContactProperty] = useState(null);
  const [viewingHotel, setViewingHotel] = useState(null);
  const [contactHotel, setContactHotel] = useState(null);
  const [viewingActivity, setViewingActivity] = useState(null);

  useEffect(() => setDraft(bookingDraft || {}), [bookingDraft]);
  const onboardingData = workflow?.onboardingData;

  useEffect(() => {
    if (workflow?.mode === 'onboarding') {
      setTripBudget(onboardingData?.budget || '');
      setTripStartDate(onboardingData?.startDate || '');
      setTripEndDate(onboardingData?.endDate || '');
      setTripStay(onboardingData?.stayOption || '');
      setTripInterests(onboardingData?.interests || []);
      setTripBucket(typeof onboardingData?.wantBucket === 'boolean' ? onboardingData.wantBucket : null);
      setTripStep(workflow.onboardingStep || 1);
    }
  }, [workflow?.mode, workflow?.onboardingStep, onboardingData]);

  const stepResponseKey = tripStep === 1 ? tripBudget
    : tripStep === 2 ? `${tripStartDate}|${tripEndDate}`
      : tripStep === 3 ? tripStay
        : tripStep === 4 ? tripInterests.join('|')
          : tripStep === 5 ? String(tripBucket)
            : '';

  useEffect(() => {
    if (workflow?.mode !== 'onboarding' || tripStep >= 6) {
      setCountdown(CARD_COUNTDOWN_SECONDS);
      return undefined;
    }

    setCountdown(CARD_COUNTDOWN_SECONDS);
    const timer = window.setInterval(() => {
      setCountdown((current) => {
        if (current > 1) return current - 1;
        window.clearInterval(timer);
        const nextStep = Math.min(6, tripStep + 1);
        setTripStep(nextStep);
        onOnboardingChange?.({ data: {}, step: nextStep });
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onOnboardingChange, stepResponseKey, tripStep, workflow?.mode]);

  if (!workflow) return null;
  const registeredDestination = workflow.mode === 'registered_activity' && workflow.activity
    ? getActivityMapDestination(workflow.activity, workflow.country || country)
    : '';
  const mapTitle = registeredDestination || workflow?.maps?.[0]?.title || workflow?.maps?.[0]?.query || country;
  const mapOpenUrl = workflow?.routeUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(registeredDestination || workflow?.maps?.[0]?.query || mapTitle)}`;
  const mapEmbedUrl = registeredDestination
    ? `https://www.google.com/maps?q=${encodeURIComponent(registeredDestination)}&output=embed`
    : workflow.mapEmbedUrl;

  const activities = Array.isArray(workflow.activities) ? workflow.activities : [];
  const selectedActivityIds = new Set((workflow.onboardingData?.selectedActivities || []).map((item) => item?.id).filter(Boolean));
  const onboardingActivities = workflow.showOnlyBucketList && selectedActivityIds.size
    ? activities.filter((item) => selectedActivityIds.has(item?.id || item?.activity_id))
    : activities;
  const activity = workflow.activity;
  const activityStage = workflow.activityStage || 'decision';
  const properties = Array.isArray(workflow.properties) ? workflow.properties : [];
  const accommodations = Array.isArray(workflow.accommodations) ? workflow.accommodations : [];
  const selectedHotel = accommodations.find((listing) => {
    const selected = String(tripStay || '');
    return selected === getStayListingLabel(listing)
      || selected === String(listing?.id || '')
      || selected === String(listing?.title || listing?.name || '');
  }) || null;
  const selectedStayValue = selectedHotel ? getStayListingLabel(selectedHotel) : tripStay;
  const propertyCountry = properties[0]?.country || 'Barbados';
  const onboardingCardStyle = { ...cardStyle, maxWidth: 460, fontSize: 14, color: '#111827' };
  const updateOnboarding = (data, step = tripStep) => onOnboardingChange?.({ data, step });
  const goToStep = (step, data = {}) => {
    const nextStep = Math.max(1, Math.min(6, step));
    setTripStep(nextStep);
    updateOnboarding(data, nextStep);
  };
  const onboardingNext = () => goToStep(tripStep + 1);
  const invalidTripDates = Boolean(tripStartDate && tripEndDate && tripEndDate <= tripStartDate);

  return (
    <section className={`voice-workflow${workflow.mode === 'leisure_dashboard' && workflow.dashboardTarget === 'wallet' ? ' voice-workflow--wallet' : ''}`} aria-live="polite" aria-label="Voice command result">

      {activity && activityStage === 'decision' && (
        <article style={{ ...cardStyle, maxWidth: 460 }}>
          <div style={{ color: '#111827', fontWeight: 800, marginBottom: 6 }}>{activityTitle(activity)}</div>
          {activity.short_description && <div style={{ color: '#374151', fontSize: 13, lineHeight: 1.45, marginBottom: 8 }}>{activity.short_description}</div>}
          <div style={{ color: '#6b7280', fontSize: 12, marginBottom: 10 }}>
            {activity.duration_text ? `⏱️ ${activity.duration_text}` : ''}{activity.base_price != null ? `  •  💰 ${activity.base_price} ${activity.price_currency || activity.currency || 'USD'}` : ''}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => onActivityDecision?.({ type: 'book', activity, draft })} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid #1E90FF', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700, cursor: 'pointer' }}>Yes, book it</button>
            <button type="button" onClick={() => onActivityDecision?.({ type: 'group', activity, draft })} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid #d1d5db', background: '#ffffff', color: '#111827', fontWeight: 700, cursor: 'pointer' }}>Add to group decisions</button>
            <button type="button" onClick={() => onActivityDecision?.({ type: 'no', activity, draft })} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid #d1d5db', background: '#ffffff', color: '#111827', fontWeight: 700, cursor: 'pointer' }}>No</button>
          </div>
        </article>
      )}

      {activity && activityStage === 'details' && (
        <article style={{ ...cardStyle, maxWidth: 460 }}>
          <div style={{ color: '#111827', fontWeight: 800, marginBottom: 6 }}>A Booking Card</div>
          <div style={{ color: '#111827', fontWeight: 700, marginBottom: 10 }}>{activityTitle(activity)}</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <div style={{ flex: 1, minWidth: 140 }}>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>Date</div>
              <input type="date" value={draft.date || ''} onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))} style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid #d1d5db' }} />
            </div>
            <div style={{ flex: 1, minWidth: 140 }}>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>Time</div>
              <input type="time" value={draft.time || ''} onChange={(event) => setDraft((current) => ({ ...current, time: event.target.value }))} style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid #d1d5db' }} />
            </div>
          </div>
          <button type="button" onClick={() => onActivityDecision?.({ type: 'confirm', activity, draft })} style={{ background: '#1E90FF', color: '#ffffff', border: 'none', borderRadius: 999, padding: '10px 14px', fontWeight: 800, cursor: 'pointer' }}>Confirm booking</button>
        </article>
      )}

      {workflow.mode === 'onboarding' && (
        <article style={onboardingCardStyle}>
          {tripStep < 6 ? <div aria-live="polite" style={{ marginBottom: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 5, color: '#64748b', fontSize: 12 }}><span>Waiting for your answer</span><span>Next card in {countdown}s</span></div><div style={{ height: 4, overflow: 'hidden', borderRadius: 999, background: '#e2e8f0' }}><div style={{ width: `${(countdown / CARD_COUNTDOWN_SECONDS) * 100}%`, height: '100%', borderRadius: 999, background: '#1E90FF', transition: 'width 1s linear' }} /></div></div> : null}
          {tripStep === 1 ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Trip Budget</div>
              <select value={tripBudget} onChange={(event) => { const value = event.target.value; setTripBudget(value); updateOnboarding({ budget: value }); }} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #d1d5db', marginBottom: 12 }}>
                <option value="">Select your budget</option>
                <option value="$200-5000">$200–5,000</option>
                <option value="$6000">$6,000</option>
                <option value="$10,000">$10,000</option>
                <option value="Other">Other</option>
              </select>
              <button type="button" disabled={!tripBudget} onClick={onboardingNext} style={{ background: '#1E90FF', color: '#ffffff', border: 'none', borderRadius: 999, padding: '8px 16px', cursor: !tripBudget ? 'not-allowed' : 'pointer' }}>Next</button>
            </>
          ) : tripStep === 2 ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Trip Dates</div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <label style={{ flex: 1, minWidth: 120, fontSize: 12 }}>Start date<input type="date" value={tripStartDate} onChange={(event) => { const value = event.target.value; setTripStartDate(value); updateOnboarding({ startDate: value }); }} style={{ display: 'block', width: '100%', marginTop: 4, padding: '6px 8px', borderRadius: 8, border: '1px solid #d1d5db' }} /></label>
                <label style={{ flex: 1, minWidth: 120, fontSize: 12 }}>End date<input type="date" value={tripEndDate} onChange={(event) => { const value = event.target.value; setTripEndDate(value); updateOnboarding({ endDate: value }); }} style={{ display: 'block', width: '100%', marginTop: 4, padding: '6px 8px', borderRadius: 8, border: '1px solid #d1d5db' }} /></label>
              </div>
              {invalidTripDates ? <div style={{ fontSize: 12, color: '#b91c1c', marginBottom: 10 }}>End date must be after the start date.</div> : null}
              <div style={{ display: 'flex', gap: 8 }}><button type="button" onClick={() => goToStep(1)} style={{ background: '#ffffff', color: '#1E90FF', border: '1px solid #1E90FF', borderRadius: 999, padding: '8px 16px', cursor: 'pointer' }}>Back</button><button type="button" disabled={!tripStartDate || !tripEndDate || invalidTripDates} onClick={onboardingNext} style={{ background: '#1E90FF', color: '#ffffff', border: 'none', borderRadius: 999, padding: '8px 16px', cursor: !tripStartDate || !tripEndDate || invalidTripDates ? 'not-allowed' : 'pointer' }}>Next</button></div>
            </>
          ) : tripStep === 3 ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Where do you plan to stay in {country}?</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', width: '100%', minWidth: 0, marginBottom: 10 }}>
                <select disabled={!workflow.accommodationsLoaded} value={selectedStayValue} onChange={(event) => { const value = event.target.value; const found = accommodations.find((listing) => getStayListingLabel(listing) === value); setTripStay(value); updateOnboarding({ stayOption: value, stayListingId: found?.id || null }); }} style={{ flex: '1 1 0', width: 0, minWidth: 0, maxWidth: '100%', padding: 8, borderRadius: 8, border: '1px solid #d1d5db' }}>
                  <option value="">Choose a place to stay in {country}</option>
                  {accommodations.map((stay) => <option key={stay.id || stay.title} value={getStayListingLabel(stay)}>{stay.title || 'Accommodation'} — {getStayListingPriceLabel(stay)} — {stay.room_type || stay.property_type || 'Stay'} — ⭐ {getStayListingRatingLabel(stay)}</option>)}
                  <option value="Not sure yet">I'm not sure yet</option>
                </select>
                {selectedHotel ? <button type="button" onClick={() => setViewingHotel(selectedHotel)} style={{ flex: '0 0 auto', background: '#F3E8FF', color: '#7E22CE', border: '1px solid #D8B4FE', borderRadius: 8, padding: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="View Details" aria-label="View accommodation details"><Eye size={20} /></button> : null}
              </div>
              {workflow.accommodationsLoading ? <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>Checking live accommodation availability for your dates...</div> : null}
              {invalidTripDates ? <div style={{ fontSize: 12, color: '#b91c1c', marginBottom: 10 }}>Please correct the date range before checking accommodation availability.</div> : null}
              {!workflow.accommodationsLoading && workflow.accommodationsError ? <div style={{ fontSize: 12, color: '#b91c1c', marginBottom: 10 }}>{workflow.accommodationsError}</div> : null}
              {workflow.accommodationsLoaded && !workflow.accommodationsLoading && !workflow.accommodationsError && !workflow.accommodations?.length ? <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>No accommodation options are available for those dates right now.</div> : null}
              {selectedHotel?.id ? <div style={{ border: '1px solid #dcfce7', background: '#f0fdf4', borderRadius: 12, padding: 12, marginBottom: 10 }}><div style={{ fontWeight: 700, color: '#14532d', marginBottom: 6 }}>Ready to Confirm</div><div style={{ fontSize: 13, color: '#166534', lineHeight: 1.5, marginBottom: 10 }}>Chat with the accommodation provider on WhatsApp to confirm {selectedHotel.title || 'your stay'} in {country} for {tripStartDate || '[start date]'} to {tripEndDate || '[end date]'}.</div><button type="button" onClick={() => setContactHotel(selectedHotel)} style={{ width: '100%', padding: '10px 12px', borderRadius: 999, border: 'none', background: '#25D366', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}>Open WhatsApp</button></div> : null}
              <button type="button" disabled={!accommodations.length} onClick={() => { const suggested = accommodations[0]; const value = getStayListingLabel(suggested); setTripStay(value); updateOnboarding({ stayOption: value, stayListingId: suggested?.id || null }); }} style={{ background: '#ffffff', border: '1px solid #1E90FF', color: '#1E90FF', borderRadius: 999, padding: '6px 12px', fontSize: 13, marginBottom: 8, cursor: !accommodations.length ? 'not-allowed' : 'pointer' }}>Suggest one for me</button>
              <button type="button" disabled={!tripStay} onClick={onboardingNext} style={{ background: '#1E90FF', color: '#ffffff', border: 'none', borderRadius: 999, padding: '8px 16px', marginLeft: 8, cursor: !tripStay ? 'not-allowed' : 'pointer' }}>Next</button>
            </>
          ) : tripStep === 4 ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Your Interests</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{['Surfing', 'Partying', 'Foodie', 'Culture', 'Nature', 'Family fun', 'Other'].map((interest) => { const selected = tripInterests.includes(interest); return <button key={interest} type="button" onClick={() => { const next = selected ? tripInterests.filter((item) => item !== interest) : [...tripInterests, interest]; setTripInterests(next); updateOnboarding({ interests: next }); }} style={{ padding: '6px 10px', borderRadius: 999, border: `1px solid ${selected ? '#1E90FF' : '#d1d5db'}`, background: selected ? '#1E90FF' : '#ffffff', color: selected ? '#ffffff' : '#111827', fontSize: 13, cursor: 'pointer' }}>{interest}</button>; })}</div>
              <div style={{ display: 'flex', gap: 8 }}><button type="button" onClick={() => goToStep(3)} style={{ background: '#ffffff', color: '#1E90FF', border: '1px solid #1E90FF', borderRadius: 999, padding: '8px 16px', cursor: 'pointer' }}>Back</button><button type="button" disabled={!tripInterests.length} onClick={onboardingNext} style={{ background: '#1E90FF', color: '#ffffff', border: 'none', borderRadius: 999, padding: '8px 16px', cursor: !tripInterests.length ? 'not-allowed' : 'pointer' }}>Next</button></div>
            </>
          ) : tripStep === 5 ? (
            <>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Bucket List</div>
              <div style={{ display: 'flex', gap: 8, flexDirection: 'column' }}><button type="button" onClick={() => { setTripBucket(true); goToStep(6, { wantBucket: true }); }} style={{ width: '100%', background: '#1E90FF', color: '#ffffff', border: 'none', borderRadius: 999, padding: '10px 0', cursor: 'pointer', fontWeight: 500 }}>Yes, curate it for me!</button><button type="button" onClick={() => { setTripBucket(false); goToStep(6, { wantBucket: false }); }} style={{ width: '100%', background: '#ffffff', color: '#1F2933', border: '1px solid #d1d5db', borderRadius: 999, padding: '10px 0', cursor: 'pointer', fontWeight: 500 }}>Choose my own</button></div>
              <button type="button" onClick={() => goToStep(4)} style={{ marginTop: 8, background: '#ffffff', color: '#1E90FF', border: '1px solid #1E90FF', borderRadius: 999, padding: '8px 16px', cursor: 'pointer' }}>Back</button>
            </>
          ) : (
            <>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>Choose activities</div>
              <div style={{ maxHeight: 250, overflowY: 'auto', marginBottom: 12, border: '1px solid #e2e8f0', borderRadius: 8, padding: 8, background: '#f8fafc' }}>
                {workflow.activitiesLoading ? <div style={{ padding: 10, textAlign: 'center', color: '#64748b' }}>Loading activities in {country}...</div> : workflow.activitiesError ? <div style={{ padding: 10, textAlign: 'center', color: '#b91c1c' }}>{workflow.activitiesError}</div> : onboardingActivities.length ? onboardingActivities.map((item) => <div key={item.id || item.title} style={{ position: 'relative', padding: 10, paddingRight: 46, marginBottom: 6, borderRadius: 8, background: '#ffffff', border: '1px solid #e2e8f0' }}><div style={{ fontWeight: 600, fontSize: 13 }}>{item.title || item.name || 'Activity'}</div><div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{item.duration_text || item.category || ''}</div><button type="button" onClick={() => setViewingActivity(item)} style={{ position: 'absolute', right: 10, top: 10, background: '#F3E8FF', color: '#7E22CE', border: '1px solid #D8B4FE', borderRadius: 6, width: 28, height: 28, padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="View Details" aria-label={`View details for ${item.title || item.name || 'activity'}`}><Eye size={16} /></button></div>) : <div style={{ padding: 10, textAlign: 'center', color: '#64748b' }}>No activities are available in {country} right now.</div>}
              </div>
              {workflow.onboardingError ? <div style={{ marginBottom: 10, color: '#b91c1c', fontSize: 12 }}>{workflow.onboardingError}</div> : null}
              <div style={{ display: 'flex', gap: 8 }}><button type="button" disabled={workflow.onboardingCompleting} onClick={() => goToStep(5)} style={{ background: '#ffffff', color: '#1E90FF', border: '1px solid #1E90FF', borderRadius: 999, padding: '8px 16px', cursor: workflow.onboardingCompleting ? 'not-allowed' : 'pointer' }}>Back</button><button type="button" disabled={workflow.onboardingCompleting} onClick={() => onOnboardingComplete?.()} style={{ background: '#1E90FF', color: '#ffffff', border: 'none', borderRadius: 999, padding: '8px 16px', cursor: workflow.onboardingCompleting ? 'not-allowed' : 'pointer' }}>{workflow.onboardingCompleting ? 'Saving…' : 'Confirm Selection'}</button></div>
            </>
          )}
        </article>
      )}

      {workflow.mode === 'property_market' && (
        <div className="voice-property-card" style={{ ...cardStyle, maxWidth: 520 }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 8 }}>{workflow.propertyType === 'land' ? `Land for Sale in ${propertyCountry}` : `Houses for Sale in ${propertyCountry}`}</div>
          <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, marginBottom: 12 }}>Select a listing to open the registered realtor's WhatsApp card.</div>
          <div style={{ display: 'grid', gap: 10, maxHeight: 360, overflowY: 'auto' }}>
            {properties.length === 0 ? <div style={{ padding: 12, borderRadius: 10, background: '#f8fafc', color: '#64748b', textAlign: 'center' }}>No matching properties are available right now.</div> : properties.map((listing) => {
              const features = workflow.propertyType === 'land'
                ? [listing?.lot_size_sqm ? `${listing.lot_size_sqm} sqm` : null, listing?.zoning_type, listing?.road_access]
                : [listing?.bedrooms ? `${listing.bedrooms} bd` : null, listing?.bathrooms ? `${listing.bathrooms} ba` : null, listing?.size_sqm ? `${listing.size_sqm} sqm` : null];
              return <div key={listing.id || listing.title} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 10, background: '#ffffff' }}>
                {listing?.cover_photo ? <img src={listing.cover_photo} alt={listing.title || 'Property listing'} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 10, marginBottom: 10 }} /> : null}
                <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{listing?.title || 'Property listing'}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{propertyLocation(listing)}</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginTop: 8 }}>{formatMoney(listing?.sale_price, listing?.currency || 'USD')}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{features.filter(Boolean).map((feature) => <span key={feature} style={{ padding: '4px 8px', borderRadius: 999, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 11, color: '#334155', fontWeight: 600 }}>{feature}</span>)}</div>
                {(listing?.description || listing?.utilities_summary || listing?.neighborhood_overview) ? <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5, marginTop: 8 }}>{`${String(listing.description || listing.utilities_summary || listing.neighborhood_overview).slice(0, 140).trim()}${String(listing.description || listing.utilities_summary || listing.neighborhood_overview).length > 140 ? '...' : ''}`}</div> : null}
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <button type="button" onClick={() => setViewingProperty(listing)} style={{ flex: 1, padding: '10px 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f172a', fontWeight: 700, cursor: 'pointer' }}>View Details</button>
                  <button type="button" onClick={() => setContactProperty(listing)} style={{ flex: 1, padding: '10px 12px', borderRadius: 999, border: 'none', background: '#111827', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}>Contact Realtor</button>
                </div>
              </div>;
            })}
          </div>
        </div>
      )}

      {workflow.mode === 'tourism_tip' ? <TourismTipCard tip={workflow.tip} category={workflow.tipCategory} actionMessage={workflow.tipActionMessage} actionError={workflow.tipActionError} actionLoading={workflow.tipActionLoading} onClose={() => onTipAction?.({ type: 'close' })} onNext={() => onTipAction?.({ type: 'next', category: workflow.tipCategory })} onAddActivity={() => onTipAction?.({ type: 'add-activity' })} onAddGroupDecision={() => onTipAction?.({ type: 'add-group-decision' })} /> : null}

      {workflow.mode === 'leisure_dashboard' ? <VoiceLeisureComponent target={workflow.dashboardTarget} country={country} showAllCountries={/\ball\s+challenges?\b/i.test(String(workflow.command || ''))} /> : null}

      {workflow.mode === 'bills' ? <OrbBillsComponent key={workflow.requestId || `${workflow.billView}:${workflow.command || ''}`} view={workflow.billView} accessToken={accessToken} draft={workflow.billDraft} onDraftChange={onBillDraftChange} /> : null}

      {!activity && activities.length > 0 && (
        <div className="voice-activity-list" aria-label="Matching activities">
          {activities.slice(0, 5).map((item, index) => (
            <article style={cardStyle} key={item?.id || item?.activity_id || `${activityTitle(item)}-${index}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 800, marginBottom: 4, color: '#111827' }}>{activityTitle(item)}</div>
                  {item?.short_description && <div style={{ fontSize: 13, color: '#374151', marginBottom: 8 }}>{item.short_description}</div>}
                </div>
              </div>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 0 }}>
                {item?.category || 'Activity'}{activityMeta(item) ? ` · ${activityMeta(item)}` : ''}{item?.location_name || item?.meeting_point_text || item?.meeting_point_address ? ` · 📍 ${item.location_name || item.meeting_point_text || item.meeting_point_address}` : ''}
              </div>
            </article>
          ))}
        </div>
      )}

      {!activity && activities.length > 0 && <p className="voice-workflow__answer">Say “choose option 1” to prepare its booking details.</p>}

      {mapEmbedUrl && (
        <div className={`voice-map-card${workflow.mode === 'map' ? ' is-fullscreen-map' : ''}`} style={{ ...cardStyle, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
          <div style={{ borderRadius: 10, overflow: 'hidden' }}>
            <iframe className="voice-map-frame" title={workflow.routeUrl ? 'Route map' : 'Map'} src={mapEmbedUrl} width="100%" height="320" style={{ border: 0, display: 'block' }} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </div>
          <div className="voice-map-actions">
            <span className="voice-map-title">{mapTitle}</span>
            <button type="button" onClick={() => window.open(mapOpenUrl, '_blank', 'noopener,noreferrer')} style={{ marginTop: 10, padding: '9px 12px', border: '1px solid #93c5fd', background: '#eff6ff', color: '#1d4ed8', borderRadius: 8, fontWeight: 800, cursor: 'pointer' }}>
              {workflow.routeUrl ? 'Open route in Google Maps' : 'Open in Google Maps'}
            </button>
          </div>
        </div>
      )}
      <PropertyDetailsModal
        key={viewingProperty?.id || 'closed'}
        listing={viewingProperty}
        onClose={() => setViewingProperty(null)}
        onContact={(listing) => { setViewingProperty(null); setContactProperty(listing); }}
      />
      <HotelDetailsModal key={viewingHotel?.id || 'closed-hotel'} hotel={viewingHotel} onClose={() => setViewingHotel(null)} />
      <ActivityDetailsModal key={viewingActivity?.id || 'closed-activity'} activity={viewingActivity} onClose={() => setViewingActivity(null)} />
      {contactHotel && <WhatsappPopUp
        phone={contactHotel.whatsapp_contact || contactHotel.contact_whatsapp || contactHotel.whatsappContact}
        listingId={contactHotel.id}
        image={contactHotel.cover_photo}
        imageAlt={contactHotel.title || 'Accommodation listing'}
        title="Ready to Confirm"
        description={`Connect with the accommodation provider for ${contactHotel.title || 'your selected stay'}.`}
        ctaLabel="Confirm on WhatsApp"
        message={`Hi, I'm ready to confirm ${contactHotel.title || 'this accommodation'} in ${country} for ${tripStartDate || '[start date]'} to ${tripEndDate || '[end date]'}.`}
        startDate={tripStartDate}
        endDate={tripEndDate}
        onClose={() => setContactHotel(null)}
      />}
      {contactProperty && <WhatsappPopUp
        phone={contactProperty.whatsapp_contact || contactProperty.contact_whatsapp || contactProperty.whatsappContact}
        listingId={contactProperty.id}
        image={contactProperty.cover_photo}
        imageAlt={contactProperty.title || 'Property listing'}
        title="Connect with the realtor"
        description={`Reach out on WhatsApp about ${contactProperty.title || 'this property'}.`}
        ctaLabel="Chat with Realtor"
        message={`Hi, I'm interested in ${contactProperty.title || 'this property'}. Could you share more details?`}
        onClose={() => setContactProperty(null)}
      />}
    </section>
  );
}
