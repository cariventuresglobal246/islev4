import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LocateFixed, MapPin, Route, X } from 'lucide-react';
import { destinationMapLinkUrl, destinationMapUrl, googleRouteMapUrl, distanceMeters, validLocation } from './challengeRouteModel';
import { recentWanderlustGps, rememberWanderlustGps } from './wanderlustGps';
import './challengeRouteButton.css';

export default function ChallengeRouteButton({ note }) {
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const dialog = useRef(null);
  const requestId = useRef(0);
  const activeNote = note;
  const destination = activeNote?.destination;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    dialog.current?.querySelector('button')?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key !== 'Tab') return;
      const elements = [...dialog.current.querySelectorAll('button:not(:disabled), a[href], iframe')];
      if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements.at(-1)?.focus(); }
      if (!event.shiftKey && document.activeElement === elements.at(-1)) { event.preventDefault(); elements[0]?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { requestId.current++; document.removeEventListener('keydown', onKey); previous?.focus(); };
  }, [open]);
  const locate = () => {
    setLoading(true); setError(''); setOrigin(null);
    const id = ++requestId.current;
    const recent = recentWanderlustGps();
    if (recent) { setOrigin(recent); setLoading(false); return; }
    if (!navigator.geolocation) { setLoading(false); setError('Location is unavailable in this browser.'); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (requestId.current !== id) return;
      rememberWanderlustGps(coords);
      setOrigin({ latitude: coords.latitude, longitude: coords.longitude }); setLoading(false);
    }, (failure) => {
      if (requestId.current !== id) return;
      setLoading(false); setError(failure?.code === 1
        ? 'Location permission is blocked for this site.'
        : failure?.code === 3
          ? 'Your location did not become available in time. Please try again.'
          : 'Your location is temporarily unavailable. Please try again.');
    }, { enableHighAccuracy: false, maximumAge: 30000, timeout: 20000 });
  };
  if (!validLocation(destination)) return null;
  const areaRoute = Boolean(note?.opportunityType && (note?.approximateLocation || note?.routeVerified !== true));
  const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY || '';
  const embeddedRoute = Boolean(origin && mapsKey);
  const mapUrl = mapsKey ? googleRouteMapUrl(origin, destination, mapsKey) : destinationMapUrl(destination);
  const distance = origin ? distanceMeters(origin, destination) : null;
  const distanceLabel = distance == null ? null : distance < 1000 ? `${Math.round(distance)} m` : `${(distance / 1000).toFixed(1)} km`;
  return <>
    <button className="challenge-route-trigger" type="button" onClick={() => { setOpen(true); locate(); }}>
      <Route size={18} strokeWidth={2.4} aria-hidden="true" />
      {areaRoute ? 'Show route to area' : note.opportunityType ? 'Show route to offer' : 'Show route to challenge'}
    </button>
    {open && createPortal(<div className="challenge-route-overlay" role="dialog" aria-modal="true" aria-label="Route to challenge" ref={dialog}>
      <div className="challenge-route-panel">
        <header className="challenge-route-header">
          <div className="challenge-route-header__title"><span className="challenge-route-eyebrow"><Route size={15} /> WANDERLUST ROUTE</span><strong>{activeNote.challengeTitle || activeNote.title}</strong><p>{areaRoute ? 'Google Maps routes to an approximate area reference point, not the business entrance.' : 'Your Google Maps road route appears below when your location is ready.'}</p></div>
          <button className="challenge-route-close" type="button" onClick={() => setOpen(false)} aria-label="Close challenge route"><X size={20} /></button>
        </header>
        <div className="challenge-route-summary">
          <div><LocateFixed size={19} aria-hidden="true" /><span><small>YOUR LOCATION</small><strong>{loading ? 'Locating…' : origin ? 'GPS ready' : 'Not shared'}</strong></span></div>
          <span className="challenge-route-summary__line" aria-hidden="true" />
          <div><MapPin size={19} aria-hidden="true" /><span><small>{areaRoute ? 'APPROXIMATE AREA' : note.opportunityType ? 'NEARBY STOP' : 'CHALLENGE STOP'}</small><strong>{destination.latitude.toFixed(5)}, {destination.longitude.toFixed(5)}</strong></span></div>
        </div>
        {distanceLabel && <p className="challenge-route-distance">About <strong>{distanceLabel}</strong> away in a straight line. Driving distance may differ.</p>}
        {error && <div className="challenge-route-error" role="alert"><span>{error} The destination map is still shown below.</span><button type="button" onClick={locate}>Try GPS again</button></div>}
        <div className="challenge-route-map">
          <iframe title={embeddedRoute ? "Google Maps road route to the challenge" : "Google Maps preview of the challenge destination"} src={mapUrl} loading="eager" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        </div>
        <div className="challenge-route-actions">
          <a className="challenge-route-map-link" href={destinationMapLinkUrl(destination)} target="_blank" rel="noopener noreferrer">{areaRoute ? 'View area in Google Maps' : 'View in Google Maps'}</a>
        </div>
        <small className="challenge-route-privacy">Google Maps uses your GPS coordinates to show the road route inside this card.</small>
      </div>
    </div>, document.body)}
  </>;
}
