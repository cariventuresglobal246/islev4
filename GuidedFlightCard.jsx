import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Plane, Search, Users, X } from 'lucide-react';
import { supabase } from './lib/supabaseClient';
import './GuidedFlightCard.css';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim();
const airports = [
  ['BGI', 'Bridgetown, Barbados'], ['SLU', 'Castries, Saint Lucia'], ['POS', 'Port of Spain, Trinidad'],
  ['ANU', "St. John's, Antigua"], ['KIN', 'Kingston, Jamaica'], ['NAS', 'Nassau, Bahamas'],
  ['SDQ', 'Santo Domingo, Dominican Republic'], ['SJU', 'San Juan, Puerto Rico'], ['GND', "St. George's, Grenada"],
  ['SVD', 'Kingstown, Saint Vincent'], ['DOM', 'Roseau, Dominica'], ['HAV', 'Havana, Cuba'],
];

const money = (value) => new Intl.NumberFormat('en-BB', { style: 'currency', currency: 'BBD', maximumFractionDigits: 0 }).format(Number(value) || 0);

export default function GuidedFlightCard({ onClose }) {
  const [origin, setOrigin] = useState('BGI');
  const [destination, setDestination] = useState('SLU');
  const [date, setDate] = useState(() => new Date(Date.now() + 86400000 * 14).toISOString().slice(0, 10));
  const [travelers, setTravelers] = useState(1);
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const destinationOptions = useMemo(() => airports.filter(([code]) => code !== origin), [origin]);

  useEffect(() => {
    if (origin === destination) setDestination(destinationOptions[0]?.[0] || 'SLU');
  }, [destination, destinationOptions, origin]);

  const search = async (event) => {
    event?.preventDefault?.();
    setLoading(true); setError(''); setSearched(true);
    try {
      let rows = null;
      try {
        const response = await fetch(`${API_BASE}/api/tourist/guided-flights?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&limit=20`);
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'API unavailable');
        rows = Array.isArray(payload.data) ? payload.data : [];
      } catch {
        const { data, error: supabaseError } = await supabase
          .schema('tourism_entities')
          .from('guided_flights')
          .select('id,flight_number,airline,origin_code,destination_code,departure_time,arrival_time,duration_minutes,price_bbd,seats_remaining,stops,is_demo')
          .eq('active', true)
          .eq('is_demo', true)
          .eq('origin_code', origin)
          .eq('destination_code', destination)
          .order('price_bbd', { ascending: true })
          .limit(20);
        if (supabaseError) throw supabaseError;
        rows = data || [];
      }
      setFlights(rows || []);
    } catch (requestError) {
      setError(requestError.message || 'Unable to search flights.');
      setFlights([]);
    } finally { setLoading(false); }
  };

  return <section className="guided-flight-card" aria-label="Guided Flight">
    <header><span><Plane size={20} /></span><div><small>CARIBBEAN TRIP HELPER</small><h2>Guided Flight</h2><p>Compare demo routes, then verify the final schedule and fare with the airline.</p></div><button type="button" onClick={onClose} aria-label="Close Guided Flight"><X /></button></header>
    <form onSubmit={search}>
      <label>From<select aria-label="Flight origin" value={origin} onChange={(event) => setOrigin(event.target.value)}>{airports.map(([code, label]) => <option key={code} value={code}>{code} - {label}</option>)}</select></label>
      <span className="flight-route-arrow"><ArrowRight /></span>
      <label>To<select aria-label="Flight destination" value={destination} onChange={(event) => setDestination(event.target.value)}>{destinationOptions.map(([code, label]) => <option key={code} value={code}>{code} - {label}</option>)}</select></label>
      <label><span><CalendarDays size={14} /> Date</span><input aria-label="Flight date" type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label><span><Users size={14} /> Travelers</span><input aria-label="Travelers" type="number" min="1" max="9" value={travelers} onChange={(event) => setTravelers(Math.max(1, Number(event.target.value) || 1))} /></label>
      <button className="guided-flight-search" type="submit" disabled={loading}><Search size={16} /> {loading ? 'Searching...' : 'Find flights'}</button>
    </form>
    <p className="guided-flight-demo-note">Demo flight data - not live inventory or a booking offer.</p>
    {error && <p className="guided-flight-error">{error}</p>}
    {searched && !loading && !error && !flights.length && <p className="guided-flight-empty">No direct demo flight matches this route. Try another Caribbean airport.</p>}
    {!!flights.length && <div className="guided-flight-results" aria-label="Flight results">{flights.map((flight) => <article key={flight.id}><div><small>{flight.airline} · DEMO</small><strong>{String(flight.departure_time).slice(0, 5)} <span>{flight.origin_code}</span> <ArrowRight size={15} /> {String(flight.arrival_time).slice(0, 5)} <span>{flight.destination_code}</span></strong><p>{Math.floor(flight.duration_minutes / 60)}h {flight.duration_minutes % 60}m · {flight.stops ? `${flight.stops} stop` : 'Direct'} · {flight.flight_number}</p></div><div><small>{travelers} traveler{travelers === 1 ? '' : 's'}</small><strong>{money(Number(flight.price_bbd) * travelers)}</strong><span>{flight.seats_remaining} demo seats</span></div></article>)}</div>}
  </section>;
}
