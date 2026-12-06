import { validLocation } from './challengeRouteModel';

let latest = null;

export function rememberWanderlustGps(coords) {
  const position = { latitude: Number(coords?.latitude), longitude: Number(coords?.longitude) };
  if (validLocation(position)) latest = { position, at: Date.now() };
}

export function recentWanderlustGps(maxAgeMs = 60_000) {
  return latest && Date.now() - latest.at <= maxAgeMs ? latest.position : null;
}

export function forgetWanderlustGps() {
  latest = null;
}
