// src/components/PublicAdvisorWidget.tsx
// SONAR_MANAGERCOCKPIT (sonar-hub.de) – Stufe 3.5 Frontend
// Öffentliches KI-Beratungs- & Termin-Chat-Widget ("SONAR Berater")
// Anbindung an Edge Function: sonar-public-advisor (Actions: chat | slots | book)
// Dynamisches Farbschema: SONAR-Blau (#0F3D6E) auf /, /cockpit, /managercockpit
//                         SONAR-Grün (#14532D) auf /foerdercockpit
//                         Markanter Rahmen & CTA immer in SONAR-Orange (#C2410C)

import { useState, useEffect, useRef, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';

export type AdvisorProductRoute = 'home' | 'cockpit' | 'foerdercockpit' | 'managercockpit';
type AdvisorTab = 'chat' | 'booking';

interface PublicAdvisorWidgetProps {
  currentRoute: AdvisorProductRoute;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface TimeSlot {
  start: string;
  end: string;
  date_key: string;
  date_label: string;
  time_label: string;
}

interface DayGroup {
  dateKey: string;
  weekdayShort: string;
  dayMonthShort: string;
  fullLabel: string;
  slots: TimeSlot[];
}

interface BookingConfirmation {
  booking_id: string;
  date_label: string;
  time_label: string;
  host_name: string;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      size?: 'normal' | 'compact' | 'flexible';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    },
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT_ID = 'sonar-cf-turnstile-script';
const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();

const PRODUCT_BY_ROUTE: Record<
  AdvisorProductRoute,
  'general' | 'cockpit' | 'foerdercockpit' | 'managercockpit'
> = {
  home: 'general',
  cockpit: 'cockpit',
  foerdercockpit: 'foerdercockpit',
  managercockpit: 'managercockpit',
};

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hallo! Ich bin der SONAR Berater. Ich beantworte dir gern Fragen zu SONAR Cockpit, Fördercockpit & Managercockpit – oder du buchst direkt oben über „Termin buchen“ ein kostenloses 30-Minuten-Erstgespräch.',
};

function groupSlotsByDay(slots: TimeSlot[]): DayGroup[] {
  const map = new Map<string, DayGroup>();
  for (const slot of slots) {
    const existing = map.get(slot.date_key);
    if (existing) {
      existing.slots.push(slot);
    } else {
      // date_label z. B. "Mo., 15.12.2026"
      const parts = slot.date_label.split(',');
      const weekdayShort = (parts[0] || '').replace('.', '').trim() || slot.date_key.slice(8, 10);
      const datePart = (parts[1] || '').trim();
      const dayMonthShort = datePart ? datePart.slice(0, 6) : slot.date_key.slice(5);
      map.set(slot.date_key, {
        dateKey: slot.date_key,
        weekdayShort,
        dayMonthShort,
        fullLabel: slot.date_label,
        slots: [slot],
      });
    }
  }
  return Array.from(map.values());
}

async function invokePublicAdvisor<T>(payload: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('sonar-public-advisor', {
    body: payload,
  });

  if (error) {
    let serverMsg = '';
    let statusInfo = '';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        if (typeof ctx.status === 'number' && ctx.status > 0) {
          statusInfo = `HTTP ${ctx.status}`;
        }
        const reader = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
        if (typeof reader.text === 'function') {
          const rawText = (await reader.text()).trim();
          if (rawText) {
            try {
              const parsed = JSON.parse(rawText);
              if (parsed && typeof parsed.error === 'string') {
                serverMsg = parsed.error;
              } else if (parsed && typeof parsed.message === 'string') {
                serverMsg = parsed.message;
              } else {
                serverMsg = rawText.slice(0, 180);
              }
            } catch {
              serverMsg = rawText.slice(0, 180);
            }
          }
        }
      }
    } catch {
      // Fallback unten
    }

    const detail = serverMsg || error.message || '';
    console.error('[SONAR Berater] Edge-Function-Fehler:', { statusInfo, detail, error });
    throw new Error(
      detail
        ? `${detail}${statusInfo && !detail.includes(statusInfo) ? ` (${statusInfo})` : ''}`
        : `Der Beratungsdienst ist kurzzeitig nicht erreichbar${statusInfo ? ` (${statusInfo})` : ''}.`,
    );
  }

  if (data && typeof data === 'object' && 'error' in data && (data as { error?: unknown }).error) {
    throw new Error(String((data as { error?: unknown }).error));
  }

  return data as T;
}

const widgetStyles = `
  .sonar-adv-wrap {
    --adv-orange: #C2410C;
    --adv-orange-hover: #9A3412;
    --adv-orange-soft: #FFF7ED;
    --adv-primary: #0F3D6E;
    --adv-primary-hover: #0B2E54;
    --adv-soft: #EBF4FC;
    --adv-soft-border: #C5DCF2;
    --adv-bg: #FDFCF9;
    --adv-surface: #FFFFFF;
    --adv-border: #D6DCE5;
    --adv-text: #121722;
    --adv-muted: #475569;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    position: fixed;
    right: 20px;
    bottom: 20px;
    z-index: 9990;
  }
  .sonar-adv-wrap[data-theme="green"] {
    --adv-primary: #14532D;
    --adv-primary-hover: #0F3F22;
    --adv-soft: #ECFDF5;
    --adv-soft-border: #A7F3D0;
  }
  .sonar-adv-launcher {
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.72rem 1.15rem;
    border-radius: 999px;
    border: 2px solid #FFFFFF;
    background: var(--adv-orange);
    color: #FFFFFF;
    font-weight: 700;
    font-size: 0.92rem;
    cursor: pointer;
    box-shadow: 0 8px 24px rgba(194, 65, 12, 0.36);
    transition: transform 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
  }
  .sonar-adv-launcher:hover {
    background: var(--adv-orange-hover);
    transform: translateY(-2px);
    box-shadow: 0 12px 28px rgba(154, 52, 18, 0.42);
  }
  .sonar-adv-launcher:focus-visible,
  .sonar-adv-close:focus-visible,
  .sonar-adv-tab:focus-visible,
  .sonar-adv-chip:focus-visible,
  .sonar-adv-send:focus-visible,
  .sonar-adv-day:focus-visible,
  .sonar-adv-slot:focus-visible,
  .sonar-adv-cta:focus-visible {
    outline: 3px solid var(--adv-primary);
    outline-offset: 2px;
  }
  .sonar-adv-panel {
    position: fixed;
    right: 20px;
    bottom: 78px;
    width: 395px;
    max-width: calc(100vw - 24px);
    height: min(630px, calc(100vh - 104px));
    background: var(--adv-bg);
    border: 1px solid var(--adv-border);
    border-radius: 16px;
    box-shadow: 0 18px 46px rgba(18, 23, 34, 0.22);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    animation: sonarAdvSlideUp 0.18s ease-out forwards;
  }
  @keyframes sonarAdvSlideUp {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .sonar-adv-header {
    background: var(--adv-orange);
    color: #FFFFFF;
    padding: 0.85rem 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    flex-shrink: 0;
  }
  .sonar-adv-header-left {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
  }
  .sonar-adv-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    letter-spacing: 0.01em;
    color: #FFFFFF;
  }
  .sonar-adv-subtitle {
    font-size: 0.72rem;
    color: rgba(255, 255, 255, 0.9);
  }
  .sonar-adv-close {
    background: rgba(255, 255, 255, 0.14);
    border: 1px solid rgba(255, 255, 255, 0.35);
    color: #FFFFFF;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 1.15rem;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.15s ease;
  }
  .sonar-adv-close:hover {
    background: rgba(255, 255, 255, 0.26);
  }
  .sonar-adv-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    background: var(--adv-surface);
    border-bottom: 1px solid var(--adv-border);
    flex-shrink: 0;
  }
  .sonar-adv-tab {
    padding: 0.7rem 0.5rem;
    border: none;
    border-bottom: 3px solid transparent;
    background: transparent;
    color: var(--adv-muted);
    font-weight: 600;
    font-size: 0.86rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
  }
  .sonar-adv-tab:hover {
    background: var(--adv-soft);
    color: var(--adv-primary);
  }
  .sonar-adv-tab[aria-selected="true"] {
    color: var(--adv-orange);
    border-bottom-color: var(--adv-orange);
    font-weight: 700;
    background: var(--adv-orange-soft);
  }
  .sonar-adv-body {
    flex: 1;
    overflow-y: auto;
    padding: 0.95rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .sonar-adv-msg {
    max-width: 88%;
    padding: 0.72rem 0.9rem;
    border-radius: 13px;
    font-size: 0.88rem;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .sonar-adv-msg-assistant {
    align-self: flex-start;
    background: var(--adv-soft);
    border: 1px solid var(--adv-soft-border);
    color: var(--adv-text);
    border-bottom-left-radius: 4px;
  }
  .sonar-adv-msg-user {
    align-self: flex-end;
    background: var(--adv-primary);
    color: #FFFFFF;
    border-bottom-right-radius: 4px;
  }
  .sonar-adv-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    margin-top: 0.2rem;
  }
  .sonar-adv-chip {
    background: var(--adv-surface);
    border: 1px solid var(--adv-soft-border);
    color: var(--adv-primary);
    border-radius: 999px;
    padding: 0.4rem 0.75rem;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    text-align: left;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .sonar-adv-chip:hover {
    background: var(--adv-soft);
    border-color: var(--adv-primary);
  }
  .sonar-adv-chip-booking {
    border-color: rgba(194, 65, 12, 0.45);
    color: var(--adv-orange);
    background: var(--adv-orange-soft);
  }
  .sonar-adv-chip-booking:hover {
    background: #FFEDD5;
    border-color: var(--adv-orange);
  }
  .sonar-adv-chat-form {
    display: flex;
    gap: 0.5rem;
    padding: 0.65rem 0.85rem;
    background: var(--adv-surface);
    border-top: 1px solid var(--adv-border);
    flex-shrink: 0;
  }
  .sonar-adv-input {
    flex: 1;
    min-width: 0;
    padding: 0.58rem 0.75rem;
    border-radius: 10px;
    border: 1px solid var(--adv-border);
    background: var(--adv-bg);
    color: var(--adv-text);
    font-size: 0.88rem;
  }
  .sonar-adv-input:focus {
    outline: none;
    border-color: var(--adv-primary);
    box-shadow: 0 0 0 2px var(--adv-soft);
  }
  .sonar-adv-send {
    padding: 0 0.9rem;
    border-radius: 10px;
    border: none;
    background: var(--adv-primary);
    color: #FFFFFF;
    font-weight: 700;
    font-size: 0.86rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.15s ease;
  }
  .sonar-adv-send:hover:not(:disabled) {
    background: var(--adv-primary-hover);
  }
  .sonar-adv-send:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .sonar-adv-section-title {
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--adv-primary);
    margin: 0 0 0.4rem 0;
  }
  .sonar-adv-days {
    display: flex;
    gap: 0.4rem;
    overflow-x: auto;
    padding-bottom: 0.25rem;
  }
  .sonar-adv-day {
    flex: 0 0 auto;
    min-width: 58px;
    padding: 0.45rem 0.5rem;
    border-radius: 10px;
    border: 1px solid var(--adv-border);
    background: var(--adv-surface);
    color: var(--adv-text);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.12rem;
    font-size: 0.75rem;
    transition: all 0.14s ease;
  }
  .sonar-adv-day:hover {
    border-color: var(--adv-primary);
    background: var(--adv-soft);
  }
  .sonar-adv-day-active {
    background: var(--adv-primary) !important;
    border-color: var(--adv-primary) !important;
    color: #FFFFFF !important;
  }
  .sonar-adv-slots {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.4rem;
  }
  .sonar-adv-slot {
    padding: 0.48rem 0.35rem;
    border-radius: 8px;
    border: 1px solid var(--adv-soft-border);
    background: var(--adv-soft);
    color: var(--adv-primary);
    font-size: 0.79rem;
    font-weight: 600;
    cursor: pointer;
    text-align: center;
    transition: all 0.14s ease;
  }
  .sonar-adv-slot:hover {
    border-color: var(--adv-primary);
  }
  .sonar-adv-slot-active {
    background: var(--adv-primary) !important;
    border-color: var(--adv-primary) !important;
    color: #FFFFFF !important;
  }
  .sonar-adv-field-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }
  .sonar-adv-field {
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
  }
  .sonar-adv-label {
    font-size: 0.74rem;
    font-weight: 600;
    color: var(--adv-muted);
  }
  .sonar-adv-cta {
    width: 100%;
    padding: 0.72rem 1rem;
    border-radius: 10px;
    border: none;
    background: var(--adv-orange);
    color: #FFFFFF;
    font-weight: 700;
    font-size: 0.9rem;
    cursor: pointer;
    transition: background-color 0.15s ease;
  }
  .sonar-adv-cta:hover:not(:disabled) {
    background: var(--adv-orange-hover);
  }
  .sonar-adv-cta:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .sonar-adv-alert {
    padding: 0.58rem 0.75rem;
    border-radius: 8px;
    font-size: 0.8rem;
    line-height: 1.4;
    background: #FEF2F2;
    border: 1px solid #FECACA;
    color: #991B1B;
  }
  .sonar-adv-confirm {
    background: var(--adv-soft);
    border: 1px solid var(--adv-soft-border);
    border-top: 3px solid var(--adv-primary);
    border-radius: 12px;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    color: var(--adv-text);
    font-size: 0.86rem;
    line-height: 1.5;
  }
  .sonar-adv-turnstile-bar {
    padding: 0.45rem 0.85rem;
    background: var(--adv-bg);
    border-top: 1px solid var(--adv-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    flex-shrink: 0;
  }
  .sonar-adv-turnstile-hint {
    font-size: 0.71rem;
    color: var(--adv-muted);
    text-align: center;
  }
  @media (max-width: 480px) {
    .sonar-adv-wrap {
      right: 12px;
      bottom: 12px;
    }
    .sonar-adv-panel {
      left: 10px;
      right: 10px;
      width: auto;
      bottom: 72px;
      height: min(590px, calc(100vh - 92px));
    }
    .sonar-adv-field-grid {
      grid-template-columns: 1fr;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .sonar-adv-panel { animation: none !important; }
    .sonar-adv-launcher, .sonar-adv-tab, .sonar-adv-chip { transition: none !important; }
    .sonar-adv-launcher:hover { transform: none !important; }
  }
`;

export default function PublicAdvisorWidget({ currentRoute }: PublicAdvisorWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AdvisorTab>('chat');

  // Chat-Status
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  // Termin-Status (slotsAttempted verhindert Endlos-Reload bei API-Fehlern)
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [slotsLoaded, setSlotsLoaded] = useState(false);
  const [slotsAttempted, setSlotsAttempted] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [selectedDateKey, setSelectedDateKey] = useState('');
  const [selectedSlotStart, setSelectedSlotStart] = useState('');

  // Buchungsformular
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerCompany, setCustomerCompany] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [topicSummary, setTopicSummary] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingResult, setBookingResult] = useState<BookingConfirmation | null>(null);

  // Cloudflare Turnstile
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState('');
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const isGreenTheme = currentRoute === 'foerdercockpit';
  const dayGroups = groupSlotsByDay(slots);
  const activeDayGroup =
    dayGroups.find((d) => d.dateKey === selectedDateKey) || dayGroups[0] || null;

  const resetTurnstile = useCallback(() => {
    setTurnstileToken('');
    if (window.turnstile && turnstileWidgetIdRef.current) {
      try {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      } catch {
        // Ignorieren, falls Widget bereits abgebaut
      }
    }
  }, []);

  // Escape schließt das Dialog-Fenster (BFSG / Tastaturbedienung)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Automatisch zum Ende des Chat-Verlaufs scrollen
  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatLoading, isOpen, activeTab]);

  // Cloudflare Turnstile erst bei geöffnetem Widget nachladen & rendern
  useEffect(() => {
    if (!isOpen) {
      if (window.turnstile && turnstileWidgetIdRef.current) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // Ignorieren
        }
        turnstileWidgetIdRef.current = null;
      }
      setTurnstileToken('');
      return;
    }

    if (!TURNSTILE_SITE_KEY) {
      setTurnstileError(
        'Sicherheitsprüfung (VITE_TURNSTILE_SITE_KEY) ist in dieser Umgebung nicht hinterlegt.',
      );
      return;
    }

    let cancelled = false;
    setTurnstileError('');

    const mountWidget = () => {
      if (cancelled || !window.turnstile || !turnstileContainerRef.current) return;
      if (turnstileWidgetIdRef.current) return;
      try {
        turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'light',
          size: 'normal',
          callback: (token: string) => {
            if (!cancelled) {
              setTurnstileToken(token);
              setTurnstileError('');
            }
          },
          'expired-callback': () => {
            if (!cancelled) setTurnstileToken('');
          },
          'error-callback': () => {
            if (!cancelled) {
              setTurnstileToken('');
              setTurnstileError(
                'Sicherheitsprüfung blockiert oder fehlgeschlagen (ggf. Adblocker kurz pausieren).',
              );
            }
          },
        });
      } catch {
        if (!cancelled) {
          setTurnstileError('Sicherheitsprüfung konnte nicht gestartet werden.');
        }
      }
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = TURNSTILE_SCRIPT_ID;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      const onLoad = () => mountWidget();
      const onError = () => {
        if (!cancelled) {
          setTurnstileError(
            'Cloudflare Turnstile konnte nicht geladen werden (ggf. Adblocker aktiv).',
          );
        }
      };
      script.addEventListener('load', onLoad);
      script.addEventListener('error', onError);

      return () => {
        cancelled = true;
        script?.removeEventListener('load', onLoad);
        script?.removeEventListener('error', onError);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Live-Slots vom Backend laden (einmalig automatisch, danach nur per Klick auf "Aktualisieren")
  const loadSlots = useCallback(async () => {
    setSlotsAttempted(true);
    setSlotsLoading(true);
    setSlotsError('');
    try {
      const res = await invokePublicAdvisor<{ slots?: TimeSlot[] }>({ action: 'slots' });
      const fetched = Array.isArray(res?.slots) ? res.slots : [];
      setSlots(fetched);
      setSlotsLoaded(true);

      const groups = groupSlotsByDay(fetched);
      if (groups.length > 0) {
        setSelectedDateKey((prev) =>
          groups.some((g) => g.dateKey === prev) ? prev : groups[0].dateKey,
        );
      } else {
        setSelectedDateKey('');
        setSelectedSlotStart('');
      }
    } catch (err) {
      setSlotsError(err instanceof Error ? err.message : 'Termine konnten nicht geladen werden.');
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && activeTab === 'booking' && !slotsAttempted && !slotsLoading) {
      loadSlots();
    }
  }, [isOpen, activeTab, slotsAttempted, slotsLoading, loadSlots]);

  // Chat-Nachricht senden
  const sendChatMessage = async (textOverride?: string) => {
    const cleanText = (textOverride ?? inputText).trim();
    if (!cleanText || chatLoading) return;

    if (!turnstileToken) {
      setChatError('Bitte warte kurz, bis die Sicherheitsprüfung unten abgeschlossen ist.');
      if (textOverride) setInputText(cleanText);
      return;
    }

    setChatError('');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: cleanText,
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setChatLoading(true);

    try {
      const res = await invokePublicAdvisor<{ reply?: string }>({
        action: 'chat',
        message: cleanText,
        history: historyForApi,
        turnstileToken,
      });

      const replyText =
        res?.reply?.trim() ||
        'Dazu berät dich unser SONAR-Team am besten kurz persönlich. Nutze gern oben den Tab „Termin buchen“.';

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: replyText },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Antwort konnte nicht geladen werden.');
    } finally {
      setChatLoading(false);
      // Turnstile-Token ist einmalig gültig -> sofort für die nächste Anfrage erneuern
      resetTurnstile();
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendChatMessage();
  };

  // Termin verbindlich anfragen
  const handleBookingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (bookingSubmitting) return;

    if (!selectedSlotStart) {
      setBookingError('Bitte wähle zuerst einen Tag und eine Uhrzeit aus.');
      return;
    }
    if (customerName.trim().length < 2) {
      setBookingError('Bitte gib deinen Namen an.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setBookingError('Bitte gib eine gültige E-Mail-Adresse an.');
      return;
    }
    if (!turnstileToken) {
      setBookingError('Bitte warte kurz, bis die Sicherheitsprüfung unten abgeschlossen ist.');
      return;
    }

    setBookingError('');
    setBookingSubmitting(true);

    try {
      const res = await invokePublicAdvisor<BookingConfirmation>({
        action: 'book',
        turnstileToken,
        slot_start: selectedSlotStart,
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        customer_company: customerCompany.trim() || undefined,
        customer_phone: customerPhone.trim() || undefined,
        topic_summary: topicSummary.trim() || undefined,
        interest_product: PRODUCT_BY_ROUTE[currentRoute] || 'general',
      });

      setBookingResult(res);
      setSelectedSlotStart('');
      setSlotsLoaded(false);
      setSlotsAttempted(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Buchung fehlgeschlagen.';
      setBookingError(msg);
      // Bei Slot-Konflikt (409) sofort aktuelle freie Termine neu laden
      if (msg.toLowerCase().includes('slot') || msg.toLowerCase().includes('vergeben')) {
        setSelectedSlotStart('');
        loadSlots();
      }
    } finally {
      setBookingSubmitting(false);
      resetTurnstile();
    }
  };

  const quickPrompts = isGreenTheme
    ? [
        'Wie unterstützt das Fördercockpit bei BAFA-Berichten?',
        'Welche Pakete & Preise gibt es?',
      ]
    : [
        'Welches SONAR-Produkt passt zu meinem Betrieb?',
        'Wie funktioniert Datenschutz & Schwärzung im Cockpit?',
      ];

  return (
    <div className="sonar-adv-wrap" data-theme={isGreenTheme ? 'green' : 'blue'}>
      <style>{widgetStyles}</style>

      {isOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="SONAR Berater – KI-Beratung und Terminbuchung"
          className="sonar-adv-panel"
        >
          {/* Header in markantem SONAR-Orange */}
          <header className="sonar-adv-header">
            <div className="sonar-adv-header-left">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <div>
                <h2 className="sonar-adv-title">SONAR Berater</h2>
                <div className="sonar-adv-subtitle">KI-Produktberatung &amp; 30-Min.-Erstgespräch</div>
              </div>
            </div>
            <button
              type="button"
              className="sonar-adv-close"
              onClick={() => setIsOpen(false)}
              aria-label="SONAR Berater schließen"
            >
              ×
            </button>
          </header>

          {/* 2-Tab-Umschalter: KI-Beratung | Termin buchen */}
          <div role="tablist" aria-label="Beratungsmodus wählen" className="sonar-adv-tabs">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              className="sonar-adv-tab"
              onClick={() => setActiveTab('chat')}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              KI-Beratung
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'booking'}
              className="sonar-adv-tab"
              onClick={() => setActiveTab('booking')}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              Termin buchen
            </button>
          </div>

          {/* TAB 1: KI-BERATUNG */}
          {activeTab === 'chat' && (
            <>
              <div className="sonar-adv-body" aria-live="polite">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`sonar-adv-msg ${
                      msg.role === 'user' ? 'sonar-adv-msg-user' : 'sonar-adv-msg-assistant'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}

                {messages.length === 1 && !chatLoading && (
                  <div className="sonar-adv-chips">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="sonar-adv-chip"
                        onClick={() => sendChatMessage(prompt)}
                      >
                        {prompt}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="sonar-adv-chip sonar-adv-chip-booking"
                      onClick={() => setActiveTab('booking')}
                    >
                      Direkt Erstgespräch buchen →
                    </button>
                  </div>
                )}

                {chatLoading && (
                  <div className="sonar-adv-msg sonar-adv-msg-assistant" style={{ opacity: 0.78 }}>
                    SONAR Berater schreibt …
                  </div>
                )}

                {chatError && (
                  <div role="alert" className="sonar-adv-alert">
                    {chatError}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form className="sonar-adv-chat-form" onSubmit={handleChatSubmit}>
                <input
                  type="text"
                  className="sonar-adv-input"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Frage zu SONAR eingeben …"
                  maxLength={1000}
                  disabled={chatLoading}
                  aria-label="Nachricht an den SONAR Berater"
                />
                <button
                  type="submit"
                  className="sonar-adv-send"
                  disabled={chatLoading || !inputText.trim()}
                  aria-label="Nachricht senden"
                >
                  Senden
                </button>
              </form>
            </>
          )}

          {/* TAB 2: TERMIN BUCHEN */}
          {activeTab === 'booking' && (
            <div className="sonar-adv-body" aria-live="polite">
              {bookingResult ? (
                <div className="sonar-adv-confirm">
                  <strong style={{ fontSize: '0.96rem', color: 'var(--adv-primary)' }}>
                    Termin bestätigt!
                  </strong>
                  <div>
                    <strong>Datum:</strong> {bookingResult.date_label}
                    <br />
                    <strong>Uhrzeit:</strong> {bookingResult.time_label}
                    <br />
                    <strong>Ansprechpartner:</strong> {bookingResult.host_name} (SONAR HQ)
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--adv-muted)' }}>
                    Wir haben dir eine Bestätigung inkl. Kalendereinladung (.ics) per E-Mail
                    gesendet.
                  </div>
                  <button
                    type="button"
                    className="sonar-adv-chip"
                    style={{ alignSelf: 'flex-start', marginTop: '0.2rem' }}
                    onClick={() => {
                      setBookingResult(null);
                      loadSlots();
                    }}
                  >
                    Weiteren Termin ansehen
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleBookingSubmit}
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '0.4rem',
                      }}
                    >
                      <h3 className="sonar-adv-section-title" style={{ margin: 0 }}>
                        1. Freien Termin wählen (30 Min.)
                      </h3>
                      <button
                        type="button"
                        onClick={loadSlots}
                        disabled={slotsLoading}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--adv-primary)',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          textDecoration: 'underline',
                        }}
                      >
                        {slotsLoading ? 'Lädt …' : 'Aktualisieren'}
                      </button>
                    </div>

                    {slotsError && (
                      <div role="alert" className="sonar-adv-alert">
                        {slotsError}
                      </div>
                    )}

                    {slotsLoading && !slotsLoaded && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--adv-muted)' }}>
                        Prüfe freie Zeitfenster im SONAR-Kalender …
                      </div>
                    )}

                    {!slotsLoading && slotsLoaded && dayGroups.length === 0 && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--adv-muted)' }}>
                        Aktuell sind in den nächsten 14 Tagen keine freien Online-Slots verfügbar.
                        Schreib uns gern kurz über die KI-Beratung oder das Kontaktformular.
                      </div>
                    )}

                    {dayGroups.length > 0 && (
                      <>
                        <div className="sonar-adv-days" role="group" aria-label="Tag wählen">
                          {dayGroups.map((day) => {
                            const active = activeDayGroup?.dateKey === day.dateKey;
                            return (
                              <button
                                key={day.dateKey}
                                type="button"
                                className={`sonar-adv-day ${active ? 'sonar-adv-day-active' : ''}`}
                                onClick={() => {
                                  setSelectedDateKey(day.dateKey);
                                  setSelectedSlotStart('');
                                }}
                              >
                                <span style={{ fontWeight: 700 }}>{day.weekdayShort}</span>
                                <span style={{ fontSize: '0.72rem', opacity: 0.9 }}>
                                  {day.dayMonthShort}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {activeDayGroup && (
                          <div style={{ marginTop: '0.55rem' }}>
                            <div
                              style={{
                                fontSize: '0.74rem',
                                color: 'var(--adv-muted)',
                                marginBottom: '0.35rem',
                              }}
                            >
                              Uhrzeiten am {activeDayGroup.fullLabel} (Europe/Berlin):
                            </div>
                            <div className="sonar-adv-slots">
                              {activeDayGroup.slots.map((slot) => {
                                const isSelected = selectedSlotStart === slot.start;
                                return (
                                  <button
                                    key={slot.start}
                                    type="button"
                                    className={`sonar-adv-slot ${
                                      isSelected ? 'sonar-adv-slot-active' : ''
                                    }`}
                                    onClick={() => setSelectedSlotStart(slot.start)}
                                  >
                                    {slot.time_label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div>
                    <h3 className="sonar-adv-section-title">2. Deine Kontaktdaten</h3>
                    <div className="sonar-adv-field-grid">
                      <label className="sonar-adv-field">
                        <span className="sonar-adv-label">Name *</span>
                        <input
                          type="text"
                          required
                          className="sonar-adv-input"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Max Mustermann"
                          maxLength={120}
                        />
                      </label>
                      <label className="sonar-adv-field">
                        <span className="sonar-adv-label">E-Mail *</span>
                        <input
                          type="email"
                          required
                          className="sonar-adv-input"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="name@firma.de"
                          maxLength={160}
                        />
                      </label>
                      <label className="sonar-adv-field">
                        <span className="sonar-adv-label">Unternehmen</span>
                        <input
                          type="text"
                          className="sonar-adv-input"
                          value={customerCompany}
                          onChange={(e) => setCustomerCompany(e.target.value)}
                          placeholder="Optional"
                          maxLength={140}
                        />
                      </label>
                      <label className="sonar-adv-field">
                        <span className="sonar-adv-label">Telefon</span>
                        <input
                          type="tel"
                          className="sonar-adv-input"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="Optional"
                          maxLength={50}
                        />
                      </label>
                    </div>
                    <label className="sonar-adv-field" style={{ marginTop: '0.5rem' }}>
                      <span className="sonar-adv-label">Worum geht es kurz? (Optional)</span>
                      <input
                        type="text"
                        className="sonar-adv-input"
                        value={topicSummary}
                        onChange={(e) => setTopicSummary(e.target.value)}
                        placeholder="z. B. Demo Cockpit, Förderprojekte, Fragen zu Paketen"
                        maxLength={500}
                      />
                    </label>
                  </div>

                  {bookingError && (
                    <div role="alert" className="sonar-adv-alert">
                      {bookingError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="sonar-adv-cta"
                    disabled={bookingSubmitting || !selectedSlotStart}
                  >
                    {bookingSubmitting
                      ? 'Termin wird verbindlich reserviert …'
                      : 'Termin verbindlich anfragen'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Gemeinsame Cloudflare-Turnstile-Prüfleiste für Chat & Buchung */}
          <div className="sonar-adv-turnstile-bar">
            <div ref={turnstileContainerRef} />
            {turnstileError ? (
              <div className="sonar-adv-turnstile-hint" style={{ color: '#991B1B' }}>
                {turnstileError}
              </div>
            ) : (
              <div className="sonar-adv-turnstile-hint">
                {turnstileToken
                  ? 'Sicherheitsprüfung aktiv · Keine Rechts-/Steuerberatung'
                  : 'Sicherheitsprüfung wird vorbereitet …'}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Schwebender Pill-Button unten rechts */}
      <button
        type="button"
        className="sonar-adv-launcher"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'SONAR Berater schließen' : 'Fragen & Termin – SONAR Berater öffnen'}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span>{isOpen ? 'Schließen' : 'Fragen & Termin'}</span>
      </button>
    </div>
  );
}
