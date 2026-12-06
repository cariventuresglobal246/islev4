import { describe, expect, it } from 'vitest';
import { destinationDirectionsUrl, destinationMapLinkUrl, destinationMapUrl, googleRouteMapUrl, distanceMeters, routeLinks, validLocation } from './challengeRouteModel';
describe('Wanderlust routes', () => {
  const origin = { latitude: 13.065, longitude: -59.55 };
  const destination = { latitude: 13.06554, longitude: -59.54954 };
  it('uses numeric coordinates, never geocodes a translated challenge name', () => {
    const links = routeLinks(origin, destination);
    const params = new URL(links.embed).searchParams;
    expect(params.get('q')).toBe('13.06554,-59.54954');
    expect(params.get('output')).toBe('embed');
    expect(new URL(links.directions).searchParams.get('origin')).toBe('13.065,-59.55');
    expect(new URL(links.directions).searchParams.get('destination')).toBe('13.06554,-59.54954');
  });
  it('embeds Google road directions with GPS and a destination map without GPS', () => {
    const route = new URL(googleRouteMapUrl(origin, destination, 'browser-key'));
    expect(route.hostname).toBe('www.google.com');
    expect(route.pathname).toBe('/maps/embed/v1/directions');
    expect(route.searchParams.get('origin')).toBe('13.065,-59.55');
    expect(route.searchParams.get('destination')).toBe('13.06554,-59.54954');
    expect(route.searchParams.get('mode')).toBe('driving');
    expect(new URL(googleRouteMapUrl(null, destination, 'browser-key')).pathname).toBe('/maps/embed/v1/place');
    expect(() => googleRouteMapUrl(origin, destination, '')).toThrow();
  });
  it('rejects missing or out-of-range locations', () => {
    expect(validLocation({ latitude: 91, longitude: 2 })).toBe(false);
    expect(validLocation({ latitude: '13', longitude: -59 })).toBe(false);
    expect(() => routeLinks(origin, null)).toThrow();
  });
  it('labels distance as straight-line rather than road distance', () => {
    expect(distanceMeters(origin, origin)).toBe(0);
    expect(distanceMeters(origin, destination)).toBeGreaterThan(70);
    expect(distanceMeters(origin, destination)).toBeLessThan(85);
  });
  it('shows a destination map and directions even when GPS permission is unavailable', () => {
    const map = new URL(destinationMapUrl(destination));
    expect(map.hostname).toBe('www.google.com');
    expect(map.searchParams.get('q')).toBe('13.06554,-59.54954');
    expect(map.searchParams.get('output')).toBe('embed');
    expect(new URL(destinationMapLinkUrl(destination)).searchParams.get('query')).toBe('13.06554,-59.54954');
    expect(new URL(destinationDirectionsUrl(destination)).searchParams.get('destination')).toBe('13.06554,-59.54954');
  });
});
