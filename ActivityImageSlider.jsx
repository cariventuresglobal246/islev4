import { useEffect, useMemo, useState } from 'react';

const imageUrls = (activity = {}) => {
  const gallery = Array.isArray(activity.gallery_image_urls)
    ? activity.gallery_image_urls
    : typeof activity.gallery_image_urls === 'string'
      ? activity.gallery_image_urls.split(',')
      : [];

  return [...new Set([activity.cover_image_url, ...gallery]
    .map((value) => String(value || '').trim())
    .filter((value) => /^https:\/\//i.test(value)))];
};

export const getActivityMapDestination = (activity = {}, fallbackCountry = '') => {
  const title = String(activity?.title || activity?.name || '').trim();
  const country = String(activity?.country || fallbackCountry || '').trim();
  // A meeting point such as "Cave Visitor Centre" is ambiguous worldwide.
  // Pin the attraction itself, independently of the visitor's UI language.
  if (/harrison.{0,3}s? cave/i.test(title) && /barbados/i.test(country)) {
    return "Harrison's Cave Eco-Adventure Park, Barbados";
  }
  return [title, country].filter(Boolean).join(', ');
};

export const getActivityImageSlides = (workflow) => {
  const sourceActivities = workflow?.activity
    ? [workflow.activity]
    : Array.isArray(workflow?.activities) ? workflow.activities.slice(0, 5) : [];

  return sourceActivities.flatMap((activity) => imageUrls(activity).map((src) => ({
    src,
    title: activity?.title || activity?.name || 'Activity',
    country: activity?.country || workflow?.country || '',
    location: activity?.location || activity?.location_name || activity?.meeting_point_address || activity?.meeting_point_text || activity?.address || activity?.city || '',
    destination: getActivityMapDestination(activity, workflow?.country),
  })));
};

export default function ActivityImageSlider({ slides, onBookingDecision }) {
  const normalizedSlides = useMemo(() => Array.isArray(slides) ? slides : [], [slides]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [origin, setOrigin] = useState('');
  const [locationStatus, setLocationStatus] = useState('idle');
  const [showRoute, setShowRoute] = useState(false);
  const slideKey = normalizedSlides.map((slide) => slide.src).join('|');

  useEffect(() => { setActiveIndex(0); setShowRoute(false); }, [slideKey]);

  useEffect(() => {
    if (normalizedSlides.length < 2) return undefined;
    const timer = window.setInterval(() => setActiveIndex((current) => (current + 1) % normalizedSlides.length), 5500);
    return () => window.clearInterval(timer);
  }, [normalizedSlides.length, slideKey]);

  const current = normalizedSlides[activeIndex] || normalizedSlides[0];
  const destination = current?.destination || [current?.title, current?.country].filter(Boolean).join(', ');

  useEffect(() => {
    const timer = window.setInterval(() => setShowRoute((visible) => !visible), 7_000);
    return () => window.clearInterval(timer);
  }, [slideKey]);

  // The browser owns the permission decision. Coordinates are passed to
  // Google Maps only after the visitor approves the native prompt.
  useEffect(() => {
    if (!destination || !navigator.geolocation) {
      setLocationStatus('unavailable');
      return undefined;
    }

    let active = true;
    setOrigin('');
    setLocationStatus('requesting');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!active) return;
        setOrigin(`${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`);
        setLocationStatus('granted');
      },
      () => active && setLocationStatus('denied'),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 120_000 },
    );
    return () => { active = false; };
  }, [destination]);

  if (!normalizedSlides.length) return null;
  const goTo = (index) => setActiveIndex((index + normalizedSlides.length) % normalizedSlides.length);
  const routeUrl = origin
    ? `https://maps.google.com/maps?output=embed&saddr=${encodeURIComponent(origin)}&daddr=${encodeURIComponent(destination)}`
    : `https://www.google.com/maps?q=${encodeURIComponent(destination)}&output=embed`;

  return (
    <aside className={`activity-image-slider${showRoute ? ' is-route-active' : ''}`} aria-label={`Images and route for ${current.title}`}>
      {normalizedSlides.map((slide, index) => (
        <img key={slide.src} src={slide.src} alt={`${slide.title}${slide.country ? ` in ${slide.country}` : ''}`} className={index === activeIndex ? 'activity-image-slider__image is-active' : 'activity-image-slider__image'} />
      ))}
      <div className="activity-image-slider__wash" aria-hidden="true" />
      <section className="activity-image-slider__route" aria-label={`Route to ${destination}`}>
        <iframe title={`Route to ${destination}`} src={routeUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
        <div className="activity-image-slider__route-label">
          <span>{origin ? `Route from your location to ${current.title}` : locationStatus === 'requesting' ? 'Requesting location permission…' : `Map for ${current.title}`}</span>
          {locationStatus === 'denied' ? <small>Location was not shared. You can still view the destination.</small> : null}
          {locationStatus === 'unavailable' ? <small>Location is unavailable on this device.</small> : null}
        </div>
      </section>
      {normalizedSlides.length > 1 ? <div className="activity-image-slider__dots" aria-label="Activity image selection">
        {normalizedSlides.map((slide, index) => <button key={`${slide.src}-dot`} type="button" aria-label={`Show image ${index + 1}`} aria-current={index === activeIndex ? 'true' : undefined} onClick={() => goTo(index)} />)}
      </div> : null}
      {onBookingDecision ? <section className="activity-image-slider__booking-prompt" aria-label="Activity booking decision"><strong>Ready to book?</strong><div><button type="button" onClick={() => onBookingDecision('yes')}>Yes</button><button type="button" onClick={() => onBookingDecision('no')}>No</button></div></section> : null}
      <p className="activity-image-slider__credit">Wikimedia Commons image</p>
    </aside>
  );
}
