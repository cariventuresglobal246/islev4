export function canonicalOrbPath(hostname) {
  return /^(?:www\.)?isleai\.net$/i.test(hostname || '') ? '/orb-avatar' : '/chat';
}
