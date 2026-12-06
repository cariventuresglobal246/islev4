import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getLiveAccessToken } from './authToken';
import { hasTourismTripEnded } from './tourismTripReset';
import {
  getTourismCategoryLabel,
  getTourismText,
  getTourismWeekdayLabels,
  localizeTourismServerMessage,
  normalizeTourismLanguage,
} from './tourismCopy';

export default function ChatBarTourism({
  visible = false,
  onTipGenerated, // optional callback(tipRow, category)
  onboardingData,
  selectedCountry,
  hasCompletedOnboarding,
  onStartOnboarding,
}) {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const language = normalizeTourismLanguage(i18n.resolvedLanguage || i18n.language);
  const localeLanguage = i18n.resolvedLanguage || i18n.language || language;
  const ct = (key, values) => getTourismText(language, key, values);
  const handleStartNewTrip = () => {
    if (typeof onStartOnboarding === 'function') {
      onStartOnboarding();
      return;
    }

    navigate('/chat');
  };

  // --- Helpers ---
  const nested =
    onboardingData?.onboarding ||
    onboardingData?.rootData ||
    onboardingData?.data ||
    null;

  const selectedCountryName = useMemo(() => {
    if (selectedCountry?.name) return String(selectedCountry.name).trim();

    const onboardingCountry =
      onboardingData?.country ||
      onboardingData?.destination_country ||
      nested?.country ||
      nested?.destination_country;
    if (onboardingCountry) return String(onboardingCountry).trim();

    try {
      const stored = localStorage.getItem('selected_country');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.name) return String(parsed.name).trim();
      }
    } catch {
      // ignore storage parse issues
    }

    return 'Barbados';
  }, [
    nested?.country,
    nested?.destination_country,
    onboardingData?.country,
    onboardingData?.destination_country,
    selectedCountry?.name,
  ]);

  const getOnboardingId = () =>
    onboardingData?.id ||
    onboardingData?.onboarding_id ||
    onboardingData?.onboardingId ||
    onboardingData?.session_id ||
    onboardingData?.trip_id ||
    nested?.id ||
    nested?.onboarding_id ||
    nested?.trip_id ||
    null;

  const getGroupId = () =>
    onboardingData?.group_id || 
    onboardingData?.groupId || 
    onboardingData?.group?.id ||
    nested?.group_id || 
    nested?.groupId || 
    nested?.group?.id || 
    (() => {
      try {
        const v = localStorage.getItem('activeGroupId');
        if (v && v !== 'null' && v !== 'undefined') return v;
      } catch {
        // ignore
      }
      return null;
    })();

  const getDaysLeft = () => {
    const endRaw = onboardingData?.endDate || onboardingData?.end_date || onboardingData?.end;
    if (!endRaw) return '--';
    const end = new Date(endRaw);
    const now = new Date();
    const diffTime = end - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  const getStayName = () => {
    const stayRaw = onboardingData?.stayOption || onboardingData?.stay_option || onboardingData?.stay;
    if (!stayRaw) return ct('notSet');
    const stayName = String(stayRaw).split('(')[0].trim();
    return stayName || ct('notSet');
  };

  const bucketActive = Boolean(
    onboardingData?.wantBucket ??
      onboardingData?.want_bucket ??
      onboardingData?.want_bucket_list ??
      onboardingData?.wantBucketList
  );
  const tripExpired = hasTourismTripEnded(
    onboardingData?.endDate ||
      onboardingData?.end_date ||
      nested?.endDate ||
      nested?.end_date
  );

  useEffect(() => {
    if (!document.querySelector('link[data-fa="true"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css';
      link.setAttribute('data-fa', 'true');
      document.head.appendChild(link);
    }
  }, []);

  // ---------- Tips popup state ----------
  const [tipOpen, setTipOpen] = useState(false);
  const [tipLoading, setTipLoading] = useState(false);
  const [tipError, setTipError] = useState('');
  const [tipActionMsg, setTipActionMsg] = useState('');
  const [tipCategory, setTipCategory] = useState(null); 
  const [tip, setTip] = useState(null);
  const [activeTipLane, setActiveTipLane] = useState('food');
  const [activityDate, setActivityDate] = useState('');
  const [activityTime, setActivityTime] = useState('');
  const tipCountRef = useRef(0);
  const TIP_SOURCE_PATTERN = ['tip', 'tip', 'tip', 'tip', 'tip', 'activity'];

  const API_BASE = useMemo(() => {
    const base = (import.meta?.env?.VITE_API_URL || '').trim();
    return base ? base.replace(/\/$/, '') : '';
  }, []);

  const fetchRandomTip = async (category, options = {}) => {
    const cat = String(category || '').trim().toLowerCase();
    const { laneCategory = null, resetPattern = false } = options;
    const token = await getLiveAccessToken();
    if (!token) {
      setTipError(ct('notSignedInYet'));
      setTip(null);
      setTipCategory(cat || laneCategory || activeTipLane || null);
      setTipOpen(true);
      return;
    }

    setTipLoading(true);
    setTipError('');
    setTipActionMsg('');
    setTip(null);
    setTipOpen(true);

    try {
      const selectedLane = laneCategory || cat || activeTipLane || 'food';
      if (resetPattern) {
        tipCountRef.current = 0;
      }
      setActiveTipLane(selectedLane);

      const patternIndex = tipCountRef.current % TIP_SOURCE_PATTERN.length;
      const isActivity = TIP_SOURCE_PATTERN[patternIndex] === 'activity';
      tipCountRef.current += 1;

      const fetchCat = isActivity ? 'activities' : selectedLane;
      const displayCat = fetchCat;
      setTipCategory(displayCat);

      const url = `${API_BASE}/api/tourist-tips/${encodeURIComponent(fetchCat)}/random?language=${encodeURIComponent(language)}&country=${encodeURIComponent(selectedCountryName)}`;
      const resp = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Accept-Language': localeLanguage,
          'X-App-Language': language,
          'X-Tourism-Country': selectedCountryName,
        },
      });

      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg =
          localizeTourismServerMessage(language, json?.error) ||
          ct('requestFailedStatus', { status: resp.status });
        throw new Error(msg);
      }

      const row = json?.data ?? null;
      if (!row) {
        setTipError(ct('noTipTryAnotherCategory'));
        setTip(null);
        setActivityDate('');
        setActivityTime('');
      } else {
        setTip(row);
        if (fetchCat === 'activities') {
          setActivityDate(tripStartISO || '');
          setActivityTime('');
        } else {
          setActivityDate('');
          setActivityTime('');
        }
        if (typeof onTipGenerated === 'function') {
          try {
            onTipGenerated(row, fetchCat);
          } catch {
            // ignore
          }
        }
      }
    } catch (e) {
      setTipError(localizeTourismServerMessage(language, e?.message) || ct('failedToLoadTip'));
      setTip(null);
    } finally {
      setTipLoading(false);
    }
  };

  // ---------- Tip actions: Add Activity / Add Group Decision ----------
  const buildTipActivityItem = () => {
    if (!tip) return null;
    
    // Fallbacks because activitiesprovider_activities uses 'title' or 'name'
    const title = tip?.attraction_name || tip?.title || tip?.name || ct('tip');
    const id = tip?.id || `${tipCategory || 'tip'}:${String(title).slice(0, 80)}`;
    
    return {
      id,
      source: 'tourist_tip',
      country: selectedCountryName,
      category: tipCategory || null,
      title: title,
      location: tip?.location || tip?.location_name || null,
      description: tip?.description || tip?.short_description || null,
      operating_hours: tip?.operating_hours || tip?.start_time || null,
      festivals: tip?.festivals || tip?.highlights || null,
      cost: tip?.base_price || tip?.price || 0,
      base_price: tip?.base_price || tip?.price || 0,
      scheduled_date: activityDate || null,
      scheduled_time: activityTime || null,
      created_at: new Date().toISOString(),
    };
  };

  const addTipAsActivity = async () => {
    try {
      setTipActionMsg('');
      setTipError('');
      const token = await getLiveAccessToken();
      if (!token) throw new Error(ct('notSignedInYet'));

      const onboarding_id = getOnboardingId();
      const group_id = getGroupId();

      const item = buildTipActivityItem();
      if (!item) throw new Error(ct('noTipToAddYet'));

      const url = `${API_BASE}/api/tourist/activities-scheduled/append`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'Accept-Language': localeLanguage,
          'X-App-Language': language,
        },
        body: JSON.stringify({
          column: 'tips_activities',
          onboarding_id: onboarding_id || undefined,
          group_id: group_id || undefined,
          items: [item],
        }),
      });

      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(
          localizeTourismServerMessage(language, json?.error) ||
            ct('requestFailedStatus', { status: resp.status })
        );
      }

      setTipActionMsg(ct('addedToYourActivities'));
    } catch (e) {
      setTipError(localizeTourismServerMessage(language, e?.message) || ct('failedToAddActivity'));
    }
  };

  const addTipAsGroupDecision = async () => {
    try {
      setTipActionMsg('');
      setTipError('');
      const token = await getLiveAccessToken();
      if (!token) throw new Error(ct('notSignedInYet'));

      const group_id = getGroupId();
      if (!group_id) throw new Error(ct('noGroupFoundForThisTripYet'));

      const url = `${API_BASE}/api/tourist/group-decisions/create`;
      const option_payload = buildTipActivityItem();
      
      const title = tip?.attraction_name || tip?.title || tip?.name || ct('tip');
      const startsAt = activityDate
        ? `${activityDate}T${activityTime || '00:00'}`
        : '';
      const meta = {
        title,
        starts_at: startsAt,
        location: tip?.location || tip?.location_name || '',
        notes: tip?.description || tip?.short_description || '',
      };

      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'Accept-Language': localeLanguage,
          'X-App-Language': language,
        },
        body: JSON.stringify({
          group_id,
          meta,
          option_payload,
        }),
      });

      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(
          localizeTourismServerMessage(language, json?.error) ||
            ct('requestFailedStatus', { status: resp.status })
        );
      }

      setTipActionMsg(ct('addedAsGroupDecision'));
    } catch (e) {
      setTipError(
        localizeTourismServerMessage(language, e?.message) || ct('failedToAddGroupDecision')
      );
    }
  };

  const openMapForTip = () => {
    const title = tip?.attraction_name || tip?.title || tip?.name || '';
    const loc = tip?.location || tip?.location_name || '';
    const q = [title, loc].filter(Boolean).join(', ');
    const url = `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=search`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // ---------- Calendar sync ----------
  const pick = (obj, keys, fallback = null) => {
    for (const k of keys) {
      const v = obj?.[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') return v;
    }
    return fallback;
  };

  const toISODate = (v) => {
    const s = String(v || '').trim();
    if (!s) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return null;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const isoToDate = (iso) => {
    if (!iso) return null;
    const d = new Date(`${iso}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const tripStartISO = useMemo(
    () =>
      toISODate(
        pick(onboardingData, ['startDate', 'start_date']) ||
          pick(nested, ['startDate', 'start_date'])
      ),
    [onboardingData, nested]
  );

  const tripEndISO = useMemo(
    () =>
      toISODate(
        pick(onboardingData, ['endDate', 'end_date']) ||
          pick(nested, ['endDate', 'end_date'])
      ),
    [onboardingData, nested]
  );

  const selectedActs = useMemo(() => {
    const raw =
      pick(onboardingData, ['selectedActivities', 'selected_activities'], null) ??
      pick(nested, ['selectedActivities', 'selected_activities'], null) ??
      [];

    if (Array.isArray(raw)) return raw;

    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    return [];
  }, [onboardingData, nested]);

  const activityDatesISO = useMemo(() => {
    const set = new Set();
    for (const a of selectedActs) {
      const d = toISODate(
        a?.scheduledDate ||
          a?.scheduled_date ||
          a?.activity_date ||
          a?.date ||
          a?.start_date ||
          a?.startDate ||
          a?.scheduledDateTime ||
          a?.scheduled_datetime
      );
      if (d) set.add(d);
    }
    return set;
  }, [selectedActs]);

  const isTouristMode = Boolean(tripStartISO && tripEndISO);
  const hasAnyActivities = activityDatesISO.size > 0;

  const baseMonth = useMemo(() => {
    if (isTouristMode) return isoToDate(tripStartISO) || new Date();
    if (hasAnyActivities) {
      const minIso = Array.from(activityDatesISO).sort()[0];
      return isoToDate(minIso) || new Date();
    }
    return new Date();
  }, [isTouristMode, tripStartISO, hasAnyActivities, activityDatesISO]);

  const baseMonthKey = useMemo(
    () => `${baseMonth.getFullYear()}-${String(baseMonth.getMonth() + 1).padStart(2, '0')}`,
    [baseMonth]
  );

  const [calendarYear, setCalendarYear] = useState(() => baseMonth.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(() => baseMonth.getMonth());

  useEffect(() => {
    setCalendarYear(baseMonth.getFullYear());
    setCalendarMonth(baseMonth.getMonth());
  }, [baseMonthKey]);

  const monthLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(localeLanguage, { month: 'long', year: 'numeric' }).format(
        new Date(calendarYear, calendarMonth, 1)
      );
    } catch {
      return `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}`;
    }
  }, [calendarMonth, calendarYear, localeLanguage]);

  const weekdayLabels = useMemo(() => getTourismWeekdayLabels(localeLanguage), [localeLanguage]);

  const calendarCells = useMemo(() => {
    const year = calendarYear;
    const month = calendarMonth;
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startDow = first.getDay(); // 0=Sun

    const cells = [];
    for (let i = 0; i < startDow; i++) cells.push({ type: 'pad', key: `pad-${i}` });

    const today = new Date();
    const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate()
    ).padStart(2, '0')}`;

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const inRange = Boolean(
        isTouristMode && tripStartISO && tripEndISO && iso >= tripStartISO && iso <= tripEndISO
      );
      const hasAct = activityDatesISO.has(iso);
      const isToday = iso === todayISO;
      cells.push({ type: 'day', key: iso, day, iso, inRange, hasAct, isToday });
    }

    return cells;
  }, [calendarMonth, calendarYear, isTouristMode, tripStartISO, tripEndISO, activityDatesISO]);

  const handlePrevMonth = () => {
    setCalendarMonth((currentMonth) => {
      if (currentMonth === 0) {
        setCalendarYear((currentYear) => currentYear - 1);
        return 11;
      }
      return currentMonth - 1;
    });
  };

  const handleNextMonth = () => {
    setCalendarMonth((currentMonth) => {
      if (currentMonth === 11) {
        setCalendarYear((currentYear) => currentYear + 1);
        return 0;
      }
      return currentMonth + 1;
    });
  };

  // ---------- Styles ----------
  const S = {
    shell: {
      position: 'absolute',
      top: 60,
      left: 0,
      width: 'min(260px, calc(100vw - 88px))',
      height: 'calc(80% - 60px)',
      background: '#ffffff',
      borderRight: '1px solid #e5e7eb',
      boxShadow: '0 6px 18px rgba(15,23,42,0.08)',
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      overflowY: 'auto',
      padding: '12px 18px 12px 12px',
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateX(0)' : 'translateX(calc(-100% - 24px))',
      transition: 'opacity .28s ease, transform .28s ease',
      pointerEvents: visible ? 'auto' : 'none',
      zIndex: 1002,
    },
    panel: {
      border: '1px solid #e5e7eb',
      borderRadius: 12,
      background: '#ffffff',
      boxShadow: '0 6px 18px rgba(15,23,42,0.08)',
      padding: 10,
      marginBottom: 10,
    },
    h3: {
      margin: '0 0 8px 0',
      fontSize: 12,
      letterSpacing: '.2px',
      color: '#64748b',
      textTransform: 'uppercase',
      display: 'flex',
      alignItems: 'center',
      gap: 6,
    },
    stat: {
      display: 'grid',
      gridTemplateColumns: '28px 1fr auto',
      alignItems: 'center',
      gap: 8,
      padding: 8,
      borderRadius: 10,
      border: '1px solid #e5e7eb',
      background: '#f8fafc',
      marginBottom: 8,
    },
    statIcon: {
      fontSize: 14,
      display: 'grid',
      placeItems: 'center',
      width: 28,
      height: 28,
      borderRadius: 8,
      background: '#f1f5f9',
      color: '#2563eb',
    },
    label: {
      fontWeight: 700,
      fontSize: 12,
      color: '#334155',
    },
    badge: {
      display: 'inline-grid',
      placeItems: 'center',
      padding: '6px 8px',
      borderRadius: 999,
      fontSize: 11,
      background: '#ffffff',
      border: '1px solid #e5e7eb',
      color: '#0f172a',
      minWidth: 28,
      maxWidth: 132,
      whiteSpace: 'normal',
      overflowWrap: 'anywhere',
      lineHeight: 1.2,
      textAlign: 'center',
    },
    chipRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
    chipBtn: (active) => ({
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 10px',
      borderRadius: 999,
      border: active ? '1px solid #bfdbfe' : '1px solid #e5e7eb',
      background: active ? '#eff6ff' : '#f1f5f9',
      color: active ? '#1d4ed8' : '#0f172a',
      fontSize: 12,
      fontWeight: 700,
      cursor: 'pointer',
      userSelect: 'none',
    }),
    cta: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 10px',
      border: '1px solid #bbf7d0',
      background: '#dcfce7',
      color: '#16a34a',
      borderRadius: 8,
      fontWeight: 700,
      fontSize: 12,
      boxShadow: '0 6px 18px rgba(15,23,42,0.08)',
      margin: '6px 8px 0 0',
      cursor: 'pointer',
    },
    ctaSecondary: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 8px',
      border: '1px solid #bfdbfe',
      background: '#eff6ff',
      color: '#1d4ed8',
      borderRadius: 6,
      fontWeight: 700,
      fontSize: 11,
      cursor: 'pointer',
    },
    monthBar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
    monthBtn: { border: '1px solid #e5e7eb', background: '#ffffff', borderRadius: 8, padding: '6px 8px', cursor: 'pointer', fontSize: 12, color: '#0f172a' },
    monthTitle: { fontSize: 12, fontWeight: 800, color: '#0f172a', textAlign: 'center', flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
    calendar: { display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 },
    weekHdr: { fontSize: 10, color: '#64748b', textAlign: 'center', padding: '2px 0', userSelect: 'none' },
    day: {
      position: 'relative',
      height: 22,
      borderRadius: 6,
      border: '1px solid #e5e7eb',
      display: 'grid',
      placeItems: 'center',
      fontSize: 11,
      background: '#ffffff',
      color: '#0f172a',
    },
    today: { outline: '2px solid #2563eb' },
    dayInRange: { background: '#ecfeff', borderColor: '#99f6e4' },
    dayHasActivity: { background: '#eef2ff', borderColor: '#c7d2fe' },
    dot: { position: 'absolute', bottom: 3, width: 6, height: 6, borderRadius: 999, background: '#22c55e' },
    legend: { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 8, fontSize: 10, color: '#64748b' },
    swatch: (bg, border) => ({ width: 10, height: 10, borderRadius: 3, background: bg, border: `1px solid ${border}`, display: 'inline-block', marginRight: 6 }),
    modalOverlay: {
      position: 'fixed',
      inset: 0,
      background: 'rgba(15, 23, 42, 0.45)',
      display: tipOpen ? 'grid' : 'none',
      placeItems: 'center',
      zIndex: 3000,
      padding: 16,
    },
    modalCard: {
      width: 'min(520px, 96vw)',
      borderRadius: 14,
      background: '#fff',
      border: '1px solid #e5e7eb',
      boxShadow: '0 20px 60px rgba(15,23,42,0.25)',
      overflow: 'hidden',
    },
    modalHeader: {
      padding: 12,
      borderBottom: '1px solid #e5e7eb',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      background: '#f8fafc',
    },
    modalTitle: {
      fontSize: 13,
      fontWeight: 800,
      color: '#0f172a',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
    },
    closeBtn: {
      border: '1px solid #e5e7eb',
      background: '#fff',
      borderRadius: 8,
      padding: '6px 8px',
      cursor: 'pointer',
      fontWeight: 800,
      color: '#0f172a',
    },
    modalBody: { padding: 12 },
    tipName: { fontSize: 16, fontWeight: 900, margin: 0, color: '#0f172a' },
    tipMeta: { marginTop: 6, fontSize: 12, color: '#475569', lineHeight: 1.35 },
    tipDesc: { marginTop: 10, fontSize: 13, color: '#0f172a', lineHeight: 1.45, whiteSpace: 'pre-wrap' },
    selectorWrap: {
      marginTop: 12,
      padding: 10,
      borderRadius: 10,
      border: '1px solid #e5e7eb',
      background: '#f8fafc',
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 10,
    },
    selectorField: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
    },
    selectorLabel: {
      fontSize: 11,
      fontWeight: 800,
      color: '#475569',
      textTransform: 'uppercase',
      letterSpacing: '.3px',
    },
    selectorInput: {
      width: '100%',
      borderRadius: 8,
      border: '1px solid #cbd5e1',
      background: '#ffffff',
      color: '#0f172a',
      padding: '8px 10px',
      fontSize: 12,
      fontWeight: 600,
      outline: 'none',
    },
    modalActions: {
      display: 'flex',
      justifyContent: 'flex-end',
      gap: 8,
      padding: 12,
      borderTop: '1px solid #e5e7eb',
      background: '#fff',
    },
    actionBtn: (variant) => ({
      padding: '8px 10px',
      borderRadius: 10,
      cursor: 'pointer',
      fontWeight: 800,
      fontSize: 12,
      border:
        variant === 'primary'
          ? '1px solid #16a34a'
          : variant === 'map'
          ? '1px solid #bfdbfe'
          : '1px solid #e5e7eb',
      background:
        variant === 'primary'
          ? '#16a34a'
          : variant === 'map'
          ? '#eff6ff'
          : '#ffffff',
      color: variant === 'primary' ? '#ffffff' : variant === 'map' ? '#1d4ed8' : '#0f172a',
    }),
    tiny: { fontSize: 12, color: '#64748b' },
  };

  const CategoryButtons = [
    { key: 'food', label: ct('food'), icon: 'fa-utensils' },
    { key: 'entertainment', label: ct('entertainment'), icon: 'fa-masks-theater' },
    { key: 'beaches', label: ct('beaches'), icon: 'fa-umbrella-beach' },
    { key: 'adventure', label: ct('adventure'), icon: 'fa-person-hiking' },
    { key: 'tours', label: ct('tours'), icon: 'fa-van-shuttle' },
  ];

  if (!hasCompletedOnboarding || tripExpired) {
    return (
      <aside style={S.shell} aria-hidden={!visible}>
        <div style={S.panel}>
          <h3 style={S.h3}>
            <i className="fa-solid fa-suitcase-rolling" /> {ct('tripOverview')}
          </h3>
          <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, marginBottom: 12 }}>
            Start a new onboarding to unlock your trip overview, calendar, and tourism tips.
          </div>
          <button type="button" style={S.ctaSecondary} onClick={handleStartNewTrip}>
            <i className="fa-solid fa-route" /> Start New Onboarding
          </button>
        </div>
      </aside>
    );
  }

  return (
    <>
      <aside style={S.shell} aria-hidden={!visible}>
        <div style={S.panel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={S.h3}>
              <i className="fa-solid fa-suitcase-rolling" /> {ct('tripOverview')}
            </h3>

            <button
              type="button"
              style={{ ...S.ctaSecondary, marginBottom: 8 }}
              onClick={() => navigate('/tourism-dashboard')}
              title={ct('openFullDashboard')}
            >
              {ct('more')} <i className="fa-solid fa-arrow-right" />
            </button>
          </div>

          <div style={S.stat}>
            <i className="fa-solid fa-wallet" style={S.statIcon} />
            <div style={S.label}>{ct('budget')}</div>
            <div style={S.badge}>{onboardingData?.budget || '--'}</div>
          </div>

          <div style={S.stat}>
            <i className="fa-solid fa-hourglass-half" style={S.statIcon} />
            <div style={S.label}>{ct('daysLeft')}</div>
            <div style={S.badge}>{getDaysLeft()}</div>
          </div>

          <div style={S.stat}>
            <i className="fa-solid fa-bed" style={S.statIcon} />
            <div style={S.label}>{ct('stay')}</div>
            <div style={S.badge}>{getStayName()}</div>
          </div>

          <div style={S.stat}>
            <i className="fa-solid fa-list-check" style={S.statIcon} />
            <div style={S.label}>{ct('bucketList')}</div>
            <div style={S.badge}>{bucketActive ? ct('active') : ct('off')}</div>
          </div>

          <div style={{ ...S.panel, marginTop: 10 }}>
            <h3 style={S.h3}>{ct('generateTips')}</h3>

            <div style={S.chipRow}>
              {CategoryButtons.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  style={S.chipBtn(activeTipLane === c.key)}
                  onClick={() => fetchRandomTip(c.key, { laneCategory: c.key, resetPattern: true })}
                  title={ct('getATip')}
                >
                  <i className={`fa-solid ${c.icon}`} /> {c.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              style={S.cta}
              onClick={() => fetchRandomTip(activeTipLane, { laneCategory: activeTipLane })}
              title={ct('generateAnotherTip')}
            >
              <i className="fa-solid fa-wand-magic-sparkles" /> {ct('generate')}
            </button>
          </div>
        </div>

        {/* Calendar */}
        <div style={S.panel}>
          <h3 style={S.h3}>
            <i className="fa-solid fa-calendar-days" /> {ct('calendar')}
          </h3>

          <div style={S.monthBar}>
            <button
              type="button"
              style={S.monthBtn}
              onClick={handlePrevMonth}
              title={ct('previousMonth')}
            >
              <i className="fa-solid fa-chevron-left" />
            </button>

            <div key={`${calendarYear}-${calendarMonth}`} style={S.monthTitle} title={monthLabel}>
              {monthLabel}
            </div>

            <button
              type="button"
              style={S.monthBtn}
              onClick={handleNextMonth}
              title={ct('nextMonth')}
            >
              <i className="fa-solid fa-chevron-right" />
            </button>
          </div>

          <div style={S.calendar}>
            {weekdayLabels.map((label, index) => (
              <div key={`w-${index}`} style={S.weekHdr}>
                {label}
              </div>
            ))}

            {calendarCells.map((c) => {
              if (c.type === 'pad') return <div key={c.key} />;

              const dayStyle = {
                ...S.day,
                ...(c.inRange ? S.dayInRange : {}),
                ...(c.hasAct ? S.dayHasActivity : {}),
                ...(c.isToday ? S.today : {}),
              };

              return (
                <div key={c.key} style={dayStyle} title={c.iso}>
                  {c.day}
                  {c.hasAct && <span style={S.dot} />}
                </div>
              );
            })}
          </div>

          <div style={S.legend}>
            {isTouristMode && (
              <span>
                <span style={S.swatch('#ecfeff', '#99f6e4')} />
                {ct('tripDates')}
              </span>
            )}
            {hasAnyActivities && (
              <span>
                <span style={S.swatch('#eef2ff', '#c7d2fe')} />
                {ct('activityScheduled')}
              </span>
            )}
            {!isTouristMode && !hasAnyActivities && <span>{ct('noTripActivityDatesYet')}</span>}
          </div>
        </div>
      </aside>

      {/* Tip Modal */}
      <div
        style={S.modalOverlay}
        onClick={() => {
          if (!tipLoading) setTipOpen(false);
        }}
        role="presentation"
      >
        <div
          style={S.modalCard}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={ct('tourismTip')}
        >
          <div style={S.modalHeader}>
            <div style={S.modalTitle}>
              <i className="fa-solid fa-wand-magic-sparkles" />
              {ct('tip')} - {getTourismCategoryLabel(language, tipCategory) || ct('tipPlural')}
              {tipLoading && <span style={S.tiny}>{ct('loading')}</span>}
            </div>
            <button type="button" style={S.closeBtn} onClick={() => setTipOpen(false)} title={ct('close')}> 
              <i className="fa-solid fa-xmark" />
            </button>
          </div>

          <div style={S.modalBody}>
            {tipError ? (
              <div style={{ fontSize: 13, color: '#b91c1c', fontWeight: 700 }}>{tipError}</div>
            ) : tipActionMsg ? (
              <div style={{ fontSize: 13, color: '#16a34a', fontWeight: 800 }}>{tipActionMsg}</div>
            ) : tip ? (
              <>
                <h4 style={S.tipName}>{tip.attraction_name || tip.title || tip.name}</h4>
                <div style={S.tipMeta}>
                  {tip.location || tip.location_name ? (
                    <>
                      <i className="fa-solid fa-location-dot" /> {tip.location || tip.location_name}
                    </>
                  ) : (
                    <span>{ct('noLocationProvided')}</span>
                  )}
                  {tip.operating_hours || tip.start_time ? (
                    <>
                      {' '}
                      • <i className="fa-solid fa-clock" /> {tip.operating_hours || tip.start_time}
                    </>
                  ) : null}
                  {(tip.base_price !== undefined || tip.price !== undefined) && (tip.base_price || tip.price) ? (
                    <>
                      {' '}
                      • <i className="fa-solid fa-tag" style={{ color: '#16a34a'}}/> <span style={{ color: '#16a34a', fontWeight: 700}}>${tip.base_price || tip.price}</span>
                    </>
                  ) : null}
                </div>
                {tip.description || tip.short_description ? <div style={S.tipDesc}>{tip.description || tip.short_description}</div> : null}
                {tip.festivals || tip.highlights ? (
                  <div style={{ marginTop: 10, fontSize: 12, color: '#475569' }}>
                    <strong>{tip.festivals ? ct('festivals') : ct('highlights')}:</strong> {tip.festivals || tip.highlights}
                  </div>
                ) : null}
                {tipCategory === 'activities' ? (
                  <div style={S.selectorWrap}>
                    <div style={S.selectorField}>
                      <label htmlFor="activity-date" style={S.selectorLabel}>
                        {ct('date')}
                      </label>
                      <input
                        id="activity-date"
                        type="date"
                        style={S.selectorInput}
                        value={activityDate}
                        min={tripStartISO || undefined}
                        max={tripEndISO || undefined}
                        onChange={(e) => setActivityDate(e.target.value)}
                      />
                    </div>

                    <div style={S.selectorField}>
                      <label htmlFor="activity-time" style={S.selectorLabel}>
                        {ct('time')}
                      </label>
                      <input
                        id="activity-time"
                        type="time"
                        style={S.selectorInput}
                        value={activityTime}
                        onChange={(e) => setActivityTime(e.target.value)}
                      />
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <div style={{ fontSize: 13, color: '#475569' }}>{ct('noTipAvailableRightNow')}</div>
            )}
          </div>

          <div style={S.modalActions}>
            <button
              type="button"
              style={S.actionBtn('secondary')}
              onClick={() => setTipOpen(false)}
              disabled={tipLoading}
            >
              {ct('close')}
            </button>

            <button
              type="button"
              style={S.actionBtn('map')}
              onClick={openMapForTip}
              disabled={tipLoading || !tip}
              title={ct('openInGoogleMaps')}
            >
              <i className="fa-solid fa-map-location-dot" /> {ct('openMap')}
            </button>

            <button
              type="button"
              style={S.actionBtn('secondary')}
              onClick={addTipAsActivity}
              disabled={tipLoading || !tip}
              title={ct('addThisTipToYourActivities')}
            >
              <i className="fa-solid fa-plus" /> {ct('addActivity')}
            </button>

            <button
              type="button"
              style={S.actionBtn('secondary')}
              onClick={addTipAsGroupDecision}
              disabled={tipLoading || !tip}
              title={ct('createAGroupDecisionForThisTip')}
            >
              <i className="fa-solid fa-users" /> {ct('addGroupDecision')}
            </button>

            <button
              type="button"
              style={S.actionBtn('primary')}
              onClick={() => fetchRandomTip(activeTipLane, { laneCategory: activeTipLane })}
              disabled={tipLoading}
              title={ct('getAnotherRandomTip')}
            >
              <i className="fa-solid fa-rotate-right" /> {ct('nextTip')}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
