import { useEffect, useMemo, useRef, useState } from 'react';

const RADIUS_METERS = 350;
const NOTIFICATION_COOLDOWN_MS = 12 * 60 * 60 * 1000;

const toCoordinate = (value) => {
  const number = Number.parseFloat(value);
  return Number.isFinite(number) ? number : null;
};

const challengeLocation = (challenge) => {
  const candidates = [challenge, ...(Array.isArray(challenge?.tasks) ? challenge.tasks : [])];
  for (const item of candidates) {
    const latitude = toCoordinate(item?.gps_latitude ?? item?.gpsLatitude ?? item?.latitude);
    const longitude = toCoordinate(item?.gps_longitude ?? item?.gpsLongitude ?? item?.longitude);
    if (latitude !== null && longitude !== null) return { latitude, longitude };
  }
  return null;
};

const distanceMeters = (from, to) => {
  const radians = (value) => (value * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const lat = radians(to.latitude - from.latitude);
  const lng = radians(to.longitude - from.longitude);
  const a = Math.sin(lat / 2) ** 2
    + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(lng / 2) ** 2;
  return earthRadius * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

export default function WanderlustNotifier({ challenges = [] }) {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState('Off');
  const [message, setMessage] = useState('Enable Wanderlust to receive nearby challenge alerts while this page is open.');
  const watchIdRef = useRef(null);
  const nearbyRef = useRef(new Set());

  const geoChallenges = useMemo(
    () => (Array.isArray(challenges) ? challenges : [])
      .map((challenge) => ({ challenge, location: challengeLocation(challenge) }))
      .filter(({ location }) => Boolean(location)),
    [challenges]
  );

  const stop = () => {
    if (watchIdRef.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchIdRef.current);
    watchIdRef.current = null;
    nearbyRef.current.clear();
    setEnabled(false);
    setStatus('Off');
    setMessage('Wanderlust is off.');
  };

  const publishToNotificationCenter = (note) => {
    try {
      const saved = JSON.parse(localStorage.getItem('isle_wanderlust_notifications') || '[]');
      const next = [note, ...saved.filter((item) => item?.id !== note.id)].slice(0, 20);
      localStorage.setItem('isle_wanderlust_notifications', JSON.stringify(next));
    } catch {
      // The live in-page alert remains available if local storage is unavailable.
    }
    window.dispatchEvent(new CustomEvent('isle:wanderlust-notification', { detail: note }));
    return note;
  };

  const addActivationNotification = () => publishToNotificationCenter({
    id: 'wanderlust:enabled',
    title: 'Wanderlust is on',
    description: geoChallenges.length
      ? `Nearby alerts are active for ${geoChallenges.length} GPS-enabled challenge${geoChallenges.length === 1 ? '' : 's'}.`
      : 'Nearby alerts are active. Challenges with GPS locations will notify you here.',
    created_at: new Date().toISOString(),
    local: true,
  });

  const addToNotificationCenter = (challenge, meters) => publishToNotificationCenter({
    id: `wanderlust:${challenge.id || challenge.title}`,
    title: `Wanderlust: ${challenge.title || 'Nearby challenge'}`,
    description: `You are about ${Math.max(1, Math.round(meters))} m away. Open Challenges to explore it.`,
    challengeId: challenge.id,
    challengeTitle: challenge.title,
    destination: challengeLocation(challenge),
    distanceMeters: Math.round(meters),
    created_at: new Date().toISOString(),
    local: true,
  });

  const sendNearbyNotification = (challenge, meters) => {
    const key = `wanderlust:last-alert:${challenge.id || challenge.title}`;
    const lastAlert = Number(localStorage.getItem(key) || 0);
    if (Date.now() - lastAlert < NOTIFICATION_COOLDOWN_MS) return;
    localStorage.setItem(key, String(Date.now()));
    const notice = addToNotificationCenter(challenge, meters);
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(notice.title, { body: notice.description, tag: notice.id, renotify: false });
    }
    setMessage(notice.description);
  };

  const start = async () => {
    if (!navigator.geolocation) {
      setStatus('Unavailable');
      setMessage('This browser does not support location services.');
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus('Notifications blocked');
        setMessage('Allow notifications to receive Wanderlust alerts.');
        return;
      }
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
      setStatus('Notifications blocked');
      setMessage('Allow notifications in your browser settings to enable Wanderlust.');
      return;
    }

    setEnabled(true);
    setStatus('Watching');
    try {
      const saved = JSON.parse(localStorage.getItem('isle_wanderlust_notifications') || '[]');
      for (const { challenge, location } of geoChallenges) {
        const old = saved.find((note) => note.id === `wanderlust:${challenge.id || challenge.title}`);
        if (old && !old.destination) publishToNotificationCenter({ ...old, destination: location, challengeTitle: challenge.title, challengeId: challenge.id });
      }
    } catch { /* Older notices can be upgraded without changing alert cooldowns. */ }
    addActivationNotification();
    setMessage(geoChallenges.length
      ? `Watching for ${geoChallenges.length} GPS-enabled challenge${geoChallenges.length === 1 ? '' : 's'} within ${RADIUS_METERS} m.`
      : 'No current challenges have GPS coordinates yet.');

    watchIdRef.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const position = { latitude: coords.latitude, longitude: coords.longitude };
        geoChallenges.forEach(({ challenge, location }) => {
          const meters = distanceMeters(position, location);
          const key = String(challenge.id || challenge.title);
          if (meters <= RADIUS_METERS && !nearbyRef.current.has(key)) {
            nearbyRef.current.add(key);
            sendNearbyNotification(challenge, meters);
          }
          if (meters > RADIUS_METERS * 1.25) nearbyRef.current.delete(key);
        });
      },
      (error) => {
        if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
        nearbyRef.current.clear();
        setEnabled(false);
        setStatus('Location unavailable');
        setMessage(error?.message || 'Location could not be read.');
      },
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 15_000 }
    );
  };

  useEffect(() => () => {
    if (watchIdRef.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchIdRef.current);
  }, []);

  return (
    <aside className="wanderlust-card" aria-live="polite">
      <div>
        <strong>Wanderlust</strong>
        <p>{message}</p>
        <small>Status: {status} · GPS stays in this browser and is only checked while this page is open.</small>
      </div>
      <button type="button" onClick={enabled ? stop : start}>
        {enabled ? 'Turn off' : 'Enable nearby alerts'}
      </button>
    </aside>
  );
}
