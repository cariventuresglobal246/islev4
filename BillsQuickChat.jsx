import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { getLiveAccessToken, refreshAccessToken } from './authToken';
import './BillsQuickChat.css';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim();

export default function BillsQuickChat({ context, fields, values = {}, ocr = null, onAnswer, title = 'Quick chat with Isle', autoStartKey = '' }) {
  const [messages, setMessages] = useState([]);
  const [current, setCurrent] = useState(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const started = useRef('');

  const askNext = async (answers) => {
    setLoading(true);
    try {
      let token = await getLiveAccessToken();
      const request = (accessToken) => fetch(`${API_BASE}/api/bills/questionnaire/next`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ context, fields, answers, ocr }),
      });
      let response = await request(token);
      if ((response.status === 401 || response.status === 403) && token) {
        token = await refreshAccessToken();
        response = await request(token);
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const authFailure = response.status === 401 || response.status === 403;
        throw new Error(authFailure ? 'Your session could not be refreshed. Please sign in again.' : (payload.error || 'Unable to continue quick chat.'));
      }
      const next = payload.data;
      setCurrent(next?.done ? null : next);
      setMessages((list) => next?.done ? [...list, { role: 'ai', text: next.summary || 'That gives me what I need. You can continue.' }] : [...list, { role: 'ai', text: next.question }]);
    } catch (error) {
      setMessages((list) => [...list, { role: 'ai', text: error.message || 'I could not load the next question.' }]);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    const key = `${context}:${autoStartKey}`;
    if (started.current === key) return;
    started.current = key;
    setMessages([]);
    setCurrent(null);
    askNext(values);
  }, [context, autoStartKey]);

  const submit = async (event) => {
    event.preventDefault();
    if (!current?.field || !draft.trim() || loading) return;
    const answer = draft.trim();
    setDraft('');
    setMessages((list) => [...list, { role: 'user', text: answer }]);
    const nextValues = { ...values, [current.field]: answer };
    onAnswer?.(current.field, answer);
    await askNext(nextValues);
  };

  return <section className="bills-quick-chat">
    <header><Sparkles size={16} /><div><strong>{title}</strong><small>One useful question at a time</small></div></header>
    <div className="bills-quick-chat-messages">{messages.map((message, index) => <p className={message.role} key={`${message.role}-${index}`}>{message.text}</p>)}{loading && <p className="ai">Thinking…</p>}</div>
    {current && <form onSubmit={submit}><input autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={current.placeholder || 'Type your answer'} /><button disabled={!draft.trim() || loading} aria-label="Send answer"><Send size={16} /></button></form>}
  </section>;
}
