export function validLocation(location) {
  return location && Number.isFinite(location.latitude) && Number.isFinite(location.longitude)
    && Math.abs(location.latitude) <= 90 && Math.abs(location.longitude) <= 180;
}
export function routeLinks(origin, destination) {
  if (!validLocation(origin) || !validLocation(destination)) throw new Error('Invalid challenge location.');
  const from = `${origin.latitude},${origin.longitude}`;
  const to = `${destination.latitude},${destination.longitude}`;
  return {
    embed: destinationMapUrl(destination),
    directions: `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', origin: from, destination: to, travelmode: 'driving' })}`,
  };
}
export function destinationMapUrl(destination) {
  if (!validLocation(destination)) throw new Error('Invalid challenge location.');
  const coordinates = `${destination.latitude},${destination.longitude}`;
  return `https://www.google.com/maps?${new URLSearchParams({ q: coordinates, z: '15', output: 'embed' })}`;
}
export function googleRouteMapUrl(origin, destination, key) {
  if (!validLocation(destination) || !key || (origin && !validLocation(origin))) throw new Error('Invalid Google Maps route configuration.');
  const to = `${destination.latitude},${destination.longitude}`;
  if (!origin) return `https://www.google.com/maps/embed/v1/place?${new URLSearchParams({ key, q: to })}`;
  return `https://www.google.com/maps/embed/v1/directions?${new URLSearchParams({ key, origin: `${origin.latitude},${origin.longitude}`, destination: to, mode: 'driving' })}`;
}
export function destinationMapLinkUrl(destination) {
  if (!validLocation(destination)) throw new Error('Invalid challenge location.');
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${destination.latitude},${destination.longitude}` })}`;
}
export function destinationDirectionsUrl(destination) {
  if (!validLocation(destination)) throw new Error('Invalid challenge location.');
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: `${destination.latitude},${destination.longitude}`, travelmode: 'driving' })}`;
}
export function distanceMeters(from, to) {
  const radians = (n) => n * Math.PI / 180;
  const a = Math.sin(radians(to.latitude - from.latitude) / 2) ** 2
    + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude))
    * Math.sin(radians(to.longitude - from.longitude) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}
