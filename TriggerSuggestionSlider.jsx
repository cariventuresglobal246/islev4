import { useEffect, useRef, useState } from 'react';
import { MessageSquareText, Trophy, WalletCards } from 'lucide-react';
import { supabase } from './lib/supabaseClient';

const FALLBACK_SUGGESTIONS = [
  'Plan a trip to Barbados.',
  'Show me activities in Trinidad.',
  'Find a place to stay in Jamaica.',
  'Give me a food tip for Barbados.',
  'Show me houses under 500,000 dollars.',
  'Help me lower my water bill.',
];

export default function TriggerSuggestionSlider({ onSelect, onOpenWallet, onOpenChallenges }) {
  const scrollerRef = useRef(null);
  const [suggestions, setSuggestions] = useState(FALLBACK_SUGGESTIONS);
  const [expanded, setExpanded] = useState(() => {
    try { return localStorage.getItem('isle_phrases_expanded') === 'true'; } catch { return false; }
  });

  useEffect(() => {
    let active = true;
    const loadSuggestions = async () => {
      const { data, error } = await supabase
        .from('trigger_suggestions')
        .select('phrase')
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .limit(30);
      if (!error && active && Array.isArray(data) && data.length) {
        setSuggestions(data.map(({ phrase }) => phrase).filter(Boolean));
      }
    };
    loadSuggestions().catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!expanded || !scroller || suggestions.length < 2) return undefined;
    let index = 0;
    const timer = window.setInterval(() => {
      const chips = [...scroller.children];
      if (!chips.length) return;
      index = (index + 1) % chips.length;
      scroller.scrollTo({ left: chips[index].offsetLeft, behavior: 'smooth' });
    }, 4200);
    return () => window.clearInterval(timer);
  }, [suggestions.length, expanded]);

  return (
    <section className="orb-trigger-suggestions" aria-label="Suggested phrases to say">
      <div className="orb-quick-actions" role="group" aria-label="Quick actions">
        <button className="orb-quick-action" type="button" aria-label={expanded ? 'Hide phrases to say' : 'Show phrases to say'} title={expanded ? 'Hide phrases to say' : 'Show phrases to say'} aria-expanded={expanded} aria-controls="orb-phrases-list" onClick={() => {
          setExpanded(!expanded);
          try { localStorage.setItem('isle_phrases_expanded', String(!expanded)); } catch { /* Optional preference. */ }
        }}><MessageSquareText size={20} aria-hidden="true" /></button>
        <button className="orb-quick-action" type="button" aria-label="Open rewards wallet" title="Open rewards wallet" onClick={onOpenWallet}><WalletCards size={20} aria-hidden="true" /></button>
        <button className="orb-quick-action" type="button" aria-label="Open challenges" title="Open challenges" onClick={onOpenChallenges}><Trophy size={20} aria-hidden="true" /></button>
      </div>
      <div className="orb-trigger-suggestions__row" id="orb-phrases-list" hidden={!expanded} style={!expanded ? { display: 'none' } : undefined}>
        <div className="orb-trigger-suggestions__scroller" ref={scrollerRef}>
          {suggestions.map((phrase) => <button type="button" className="orb-trigger-suggestions__chip" key={phrase} onClick={() => onSelect?.(phrase)}>
            <span>Suggested trigger</span>{phrase}
          </button>)}
        </div>
      </div>
    </section>
  );
}
