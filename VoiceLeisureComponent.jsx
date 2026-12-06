import { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabaseClient';
import { getLiveAccessToken, getStoredAccessToken } from './authToken';
import MyTrip from './touristtabs/MyTrip';
import ChallengesTab from './touristtabs/ChallengesTab';
import CollaborationTab from './touristtabs/CollaborationTab';
import RewardsWallet from './RewardsWallet';

const theme = {
  surface: 'var(--theme-surface)',
  surfaceStrong: 'var(--theme-surface-strong)',
  text: 'var(--theme-text)',
  textMuted: 'var(--theme-text-muted)',
  border: 'var(--theme-border)',
  accent: 'var(--theme-accent)',
  accentSoft: 'var(--theme-accent-soft)',
  nav: 'var(--theme-nav-bg)',
  navText: 'var(--theme-nav-text)',
  shadow: 'var(--theme-shadow)',
};

const createVoiceSurfaceStyles = () => ({
  card: { padding: 16, border: `1px solid ${theme.border}`, marginBottom: 16, background: theme.surface, borderRadius: 12, boxShadow: theme.shadow, color: theme.text },
  h2: { margin: '0 0 10px', fontSize: 18, fontWeight: 900, color: theme.text },
  h3: { margin: '0 0 8px', fontSize: 15, fontWeight: 900, color: theme.text },
  muted: { color: theme.textMuted, fontSize: 13 },
  mini: { color: theme.textMuted, fontSize: 12 },
  pill: { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 999, border: `1px solid ${theme.border}`, background: theme.surfaceStrong, color: theme.text, fontSize: 12, fontWeight: 700 },
  btn: { padding: '10px 12px', borderRadius: 12, border: `1px solid ${theme.border}`, background: theme.surfaceStrong, color: theme.text, cursor: 'pointer', fontWeight: 800 },
  btnPrimary: { padding: '10px 12px', borderRadius: 12, border: `1px solid ${theme.accent}`, background: theme.accentSoft, color: theme.accent, cursor: 'pointer', fontWeight: 900 },
  select: { padding: '8px 10px', borderRadius: 12, border: `1px solid ${theme.border}`, background: theme.surfaceStrong, color: theme.text, fontWeight: 700, maxWidth: '100%' },
  input: { padding: '8px 10px', borderRadius: 10, border: `1px solid ${theme.border}`, background: theme.surfaceStrong, color: theme.text, width: '100%' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: { textAlign: 'left', padding: '10px 8px', borderBottom: `1px solid ${theme.border}` },
  td: { padding: '10px 8px', borderBottom: `1px solid ${theme.border}`, verticalAlign: 'top' },
  grid2: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 },
  kanban: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 },
  col: { border: `1px solid ${theme.border}`, borderRadius: 12, padding: 10, background: theme.surface, minHeight: 180 },
  task: { border: `1px solid ${theme.border}`, borderRadius: 10, padding: 10, background: theme.surfaceStrong, marginBottom: 10 },
  map: { width: '100%', minHeight: 220, borderRadius: 12, overflow: 'hidden' },
  toast: { padding: 10, borderRadius: 10, background: theme.accentSoft, color: theme.text, border: `1px solid ${theme.border}` },
  modalBackdrop: { position: 'fixed', inset: 0, zIndex: 5000, display: 'grid', placeItems: 'center', padding: 16, background: 'rgba(0,0,0,.45)' },
  modal: { width: 'min(720px, 100%)', maxHeight: '85dvh', overflow: 'auto', padding: 16, borderRadius: 16, background: theme.surface, color: theme.text, boxShadow: theme.shadow },
});

export default function VoiceLeisureComponent({ target, country = 'Barbados', showAllCountries = false }) {
  const [accessToken, setAccessToken] = useState(() => getStoredAccessToken());
  const S = useMemo(createVoiceSurfaceStyles, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setAccessToken(data?.session?.access_token || getStoredAccessToken());
    }).catch(() => {});
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccessToken(session?.access_token || getStoredAccessToken());
    });
    return () => {
      alive = false;
      listener?.subscription?.unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!accessToken) getLiveAccessToken().then((token) => token && setAccessToken(token)).catch(() => {});
  }, [accessToken]);

  return (
    <section className="voice-leisure-component" aria-label={`${target} component`} style={{ width: 'min(100%, 1100px)', margin: '18px auto 0', color: theme.text }}>
      {target?.startsWith('trip-') ? <MyTrip key={target} S={S} accessToken={accessToken} selectedCountryName={country} voiceView={target} /> : null}
      {target === 'challenges' ? <ChallengesTab S={S} accessToken={accessToken} apiBase="/api/tourist" selectedCountryName={country} showAllCountries={showAllCountries} /> : null}
      {target === 'wallet' ? <RewardsWallet /> : null}
      {target?.startsWith('collaboration-') ? <CollaborationTab key={target} S={S} voiceView={target} /> : null}
    </section>
  );
}
