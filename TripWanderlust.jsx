import { createPortal } from 'react-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getLiveAccessToken, refreshAccessToken } from './authToken';
import { supabase } from './lib/supabaseClient';
import { buildWanderlustOpportunities, nearbyWanderlustMatches, OPPORTUNITY_LABELS } from './wanderlustOpportunities';
import { forgetWanderlustGps, rememberWanderlustGps } from './wanderlustGps';

export default function TripWanderlust({ country = 'Barbados', visible = false }) {
  const [enabled, setEnabled] = useState(false);
  const [sources, setSources] = useState(null);
  const [position, setPosition] = useState(null), [error, setError] = useState('');
  const inRange = useRef(new Set()), userId = useRef(null), requestVersion = useRef(0);
  const model = useMemo(() => buildWanderlustOpportunities(sources || {}, { country, compareCountries: true }), [sources, country]);
  const nearby = useMemo(() => position ? nearbyWanderlustMatches(model.candidates, position, Infinity) : [], [model.candidates, position]);
  const stop = () => { setEnabled(false); setPosition(null); forgetWanderlustGps(); inRange.current.clear(); };
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (userId.current && session?.user?.id !== userId.current)) {
        requestVersion.current++;
        stop(); setSources(null); userId.current = null;
        try { const notes = JSON.parse(localStorage.getItem('isle_wanderlust_notifications') || '[]'); localStorage.setItem('isle_wanderlust_notifications', JSON.stringify(notes.filter((note) => !note.opportunityType))); } catch { /* Optional persistence. */ }
        window.dispatchEvent(new Event('isle:wanderlust-clear'));
      }
    });
    return () => { data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const controller = new AbortController();
    const load = async () => {
      const version = ++requestVersion.current;
      try {
        let token = await getLiveAccessToken();
        if (!token) { setEnabled(false); throw new Error('Please sign in to enable Wanderlust.'); }
        const send = () => fetch('/api/wanderlust/opportunities', { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
        let response = await send();
        if (response.status === 401) { token = await refreshAccessToken(); if (token) response = await send(); }
        const data = await response.json();
        if (!response.ok) { if (response.status === 401) setEnabled(false); throw new Error(data.error || 'Wanderlust could not load.'); }
        if (!active || version !== requestVersion.current) return;
        userId.current = data.userId; setSources(data);

      } catch (failure) { if (active && version === requestVersion.current && failure.name !== 'AbortError') { setSources(null); setError(failure.message); } }
    };
    load();
    const timer = window.setInterval(load, 60000);
    return () => { active = false; controller.abort(); window.clearInterval(timer); };
  }, [country, enabled]);

  useEffect(() => {
    if (!enabled) return;
    if (!navigator.geolocation) { setError('Location is unavailable in this browser.'); setEnabled(false); return; }
    const id = navigator.geolocation.watchPosition(({ coords }) => { rememberWanderlustGps(coords); setPosition({ latitude: coords.latitude, longitude: coords.longitude }); }, (failure) => { setError(failure?.code === 1 ? 'Allow location access to find nearby opportunities.' : 'Your location is temporarily unavailable. Try nearby alerts again.'); setEnabled(false); }, { enableHighAccuracy: false, maximumAge: 30000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !sources?.userId) return;
    const current = new Set(nearby.map((item) => item.key));
    for (const item of [...nearby].reverse()) {
      if (inRange.current.has(item.key)) continue;
      const cooldownKey = `wanderlust:${sources.userId}:${item.key}`;
      let last = 0;
      try { last = Number(localStorage.getItem(cooldownKey) || 0); } catch { /* Live notices still work. */ }
      const saved = (() => { try { return JSON.parse(localStorage.getItem('isle_wanderlust_notifications') || '[]'); } catch { return []; } })();
      const old = saved.find((note) => note.id === `wanderlust:opportunity:${item.key}`);
      const needsAreaRouteUpgrade = item.approximateLocation && (!old?.destination || old.approximateLocation !== true);
      if (Date.now() - last < 12 * 60 * 60 * 1000 && !needsAreaRouteUpgrade) continue;
      const distance = item.distance < 1000 ? `${Math.round(item.distance)} m` : `${(item.distance / 1000).toFixed(1)} km`;
      const locationLabel = item.approximateLocation ? `Approx. ${distance} to ${item.locationLabel || `${item.country} reference point`}` : `${distance} away`;
      const note = { id: `wanderlust:opportunity:${item.key}`, ownerUserId: sources.userId, opportunityType: item.kind, routeVerified: !item.approximateLocation, approximateLocation: item.approximateLocation, distanceMeters: item.distance, title: `Wanderlust: ${item.title}`, description: `${OPPORTUNITY_LABELS[item.kind]} · ${locationLabel}. ${item.terms}${item.cashCost != null ? ` Estimated ${item.currency} ${item.cashCost.toFixed(2)}.` : ''}`, destination: item.location, created_at: new Date().toISOString(), local: true };
      try {
        localStorage.setItem('isle_wanderlust_notifications', JSON.stringify([note, ...saved.filter((old) => old.id !== note.id && (!old.ownerUserId || old.ownerUserId === sources.userId))]));
        localStorage.setItem(cooldownKey, String(Date.now()));
      } catch { /* No persistent GPS history is needed. */ }
      window.dispatchEvent(new CustomEvent('isle:wanderlust-notification', { detail: note }));
    }
    inRange.current = current;
  }, [nearby, enabled, sources?.userId]);

  const [controls, setControls] = useState(null);
  useEffect(() => {
    setControls(visible ? document.getElementById('orb-wanderlust-alert-controls') : null);
  }, [visible]);
  if (!visible || !controls) return null;
  return createPortal(<div>
    <button type="button" className="orb-notification-all" onClick={enabled ? stop : () => { setError(''); setEnabled(true); }}>
      {enabled ? 'Turn off nearby alerts' : 'Enable nearby alerts'}
    </button>
    {error && <p role="alert">{error}</p>}
  </div>, controls);
}
