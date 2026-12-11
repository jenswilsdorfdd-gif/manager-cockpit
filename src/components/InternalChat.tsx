// src/components/InternalChat.tsx
// Interner Team-Chat im Papier-Weiß- / Schiefer-Dark- & 3-Farben-Design (0 Emojis)

import { useState, useEffect, useRef, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';

interface ChatMessage {
  id: string;
  workspace_id?: string;
  sender_id: string | null;
  recipient_id: string | null;
  message: string;
  created_at: string;
}

interface Profile {
  id: string;
  first_name: string;
  last_name?: string | null;
}

const chatStyles = `
  .ic-wrap { display: flex; flex-direction: column; height: 75vh; background-color: var(--mgmt-surface, #FDFCF9); border-radius: 14px; border: 1px solid var(--mgmt-border, #D6DCE5); border-top: 4px solid var(--mgmt-blue, #0F3D6E); box-shadow: var(--mgmt-shadow, 0 2px 10px rgba(18, 23, 34, 0.06)); overflow: hidden; color: var(--mgmt-text, #121722); }
  .ic-header { padding: 1.15rem 1.75rem; display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; border-bottom: 1px solid var(--mgmt-border, #D6DCE5); background-color: var(--mgmt-surface, #FDFCF9); }
  .ic-select { padding: 0.52rem 0.9rem; border-radius: 8px; background-color: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-blue, #0F3D6E); cursor: pointer; font-weight: 600; font-size: 0.88rem; }
  .ic-feed { flex: 1; padding: 1.5rem 1.75rem; overflow-y: auto; display: flex; flex-direction: column; gap: 1.05rem; background-color: var(--mgmt-bg, #F4F3EE); }
  .ic-bubble { padding: 0.85rem 1.2rem; font-size: 0.96rem; line-height: 1.5; border-radius: 14px; white-space: pre-wrap; word-break: break-word; }
  .ic-bubble-me { background-color: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border-bottom-right-radius: 4px; }
  .ic-bubble-other { background-color: var(--mgmt-surface, #FDFCF9); color: var(--mgmt-text, #121722); border: 1px solid var(--mgmt-border, #D6DCE5); border-bottom-left-radius: 4px; }
  .ic-form { padding: 1.05rem 1.75rem; background-color: var(--mgmt-surface, #FDFCF9); display: flex; gap: 0.8rem; border-top: 1px solid var(--mgmt-border, #D6DCE5); }
  .ic-input { flex: 1; padding: 0.82rem 1.05rem; border-radius: 10px; background-color: var(--mgmt-bg, #F4F3EE); color: var(--mgmt-text, #121722); font-size: 0.95rem; border: 1px solid var(--mgmt-border, #D6DCE5); }
  .ic-input::placeholder { color: var(--mgmt-muted, #475569); opacity: 0.85; }
  .ic-send { padding: 0 1.5rem; background-color: var(--mgmt-blue, #0F3D6E); color: #FDFCF9; border: 1px solid var(--mgmt-blue, #0F3D6E); border-radius: 10px; font-weight: 700; font-size: 0.94rem; cursor: pointer; transition: background-color 0.16s ease, opacity 0.16s ease; }
  .ic-send:hover:not(:disabled) { background-color: #0B2E54; border-color: #0B2E54; }
  .ic-send:disabled { opacity: 0.55; cursor: not-allowed; }
  .ic-select:focus-visible, .ic-input:focus-visible, .ic-send:focus-visible { outline: 2px solid var(--mgmt-focus, #0F3D6E) !important; outline-offset: 2px !important; }
`;

export default function InternalChat() {
  const { activeWorkspaceId, activeWorkspace, actorId, teamProfiles } = useManagement();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [fallbackUserId, setFallbackUserId] = useState<string | null>(null);
  const [localProfiles, setLocalProfiles] = useState<Profile[]>([]);
  const [recipient, setRecipient] = useState<string>('all');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const effectiveWorkspaceId = activeWorkspaceId || HQ_WORKSPACE_ID;
  const effectiveUserId = actorId || fallbackUserId;

  // 1. Aktiven Auth-User als Sicherheits-Fallback ermitteln (falls noch ohne Provider gemountet)
  useEffect(() => {
    if (actorId) return;
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setFallbackUserId(user.id);
    });
  }, [actorId]);

  // 2. Workspace-isolierte Empfänger-Profile laden (kein Profil-Leak in Nicht-HQ-Workspaces)
  useEffect(() => {
    let cancelled = false;
    setRecipient('all');

    const loadWorkspaceProfiles = async () => {
      const { data: wsMembers } = await supabase
        .from('management_workspace_members')
        .select('user_id, display_name')
        .eq('workspace_id', effectiveWorkspaceId)
        .eq('is_active', true);

      const allowedMemberIds = new Set<string>(
        (wsMembers || [])
          .map((m: { user_id: string | null }) => m.user_id)
          .filter((uid): uid is string => Boolean(uid))
      );

      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name')
        .order('first_name', { ascending: true });

      if (cancelled) return;

      const byId = new Map<string, Profile>();

      // Im HQ-Workspace alle hinterlegten Team-Profile zulassen; in Partner-/Kunden-Workspaces strikt nur eigene Mitglieder
      const isHq = effectiveWorkspaceId === HQ_WORKSPACE_ID;

      for (const tp of teamProfiles) {
        if (isHq || allowedMemberIds.has(tp.id)) {
          byId.set(tp.id, tp);
        }
      }

      if (Array.isArray(profileData)) {
        for (const p of profileData) {
          if (isHq || allowedMemberIds.has(p.id)) {
            byId.set(p.id, p);
          }
        }
      }

      if (Array.isArray(wsMembers)) {
        for (const m of wsMembers) {
          if (m.user_id && !byId.has(m.user_id)) {
            const parts = String(m.display_name || 'Team').trim().split(' ');
            byId.set(m.user_id, {
              id: m.user_id,
              first_name: parts[0] || 'Team',
              last_name: parts.slice(1).join(' ') || null,
            });
          }
        }
      }

      setLocalProfiles(Array.from(byId.values()));
    };

    loadWorkspaceProfiles();

    return () => {
      cancelled = true;
    };
  }, [effectiveWorkspaceId, teamProfiles]);

  // 3. Nachrichten des aktiven Workspaces laden & Realtime-Kanal abonnieren
  useEffect(() => {
    let cancelled = false;

    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('workspace_id', effectiveWorkspaceId)
        .order('created_at', { ascending: true });

      if (!cancelled) {
        if (error) {
          console.error('Fehler beim Laden der Chat-Nachrichten:', error);
        } else {
          setMessages((data as ChatMessage[]) || []);
        }
      }
    };

    fetchMessages();

    const channel = supabase
      .channel(`mgmt_chat_${effectiveWorkspaceId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `workspace_id=eq.${effectiveWorkspaceId}`,
        },
        (payload) => {
          const incoming = payload.new as ChatMessage;
          if ((incoming.workspace_id || HQ_WORKSPACE_ID) !== effectiveWorkspaceId) return;
          setMessages((prev) =>
            prev.some((existing) => existing.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [effectiveWorkspaceId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = newMessage.trim();
    if (!trimmed || !effectiveUserId || sending) return;

    setSending(true);
    setSendError(null);

    const { data, error } = await supabase
      .from('chat_messages')
      .insert([
        {
          workspace_id: effectiveWorkspaceId,
          sender_id: effectiveUserId,
          recipient_id: recipient === 'all' ? null : recipient,
          message: trimmed,
        },
      ])
      .select('*')
      .single();

    setSending(false);

    if (error) {
      console.error('Fehler beim Senden:', error);
      setSendError(error.message || 'Nachricht konnte nicht gesendet werden.');
    } else {
      setNewMessage('');
      if (data) {
        const inserted = data as ChatMessage;
        setMessages((prev) =>
          prev.some((existing) => existing.id === inserted.id) ? prev : [...prev, inserted]
        );
      }
    }
  };

  const formatUser = (uuid: string | null) => {
    if (!uuid) return 'Alle';
    if (uuid === effectiveUserId) return 'Du';
    const userProfile = localProfiles.find((p) => p.id === uuid);
    if (!userProfile) return 'Teammitglied';
    return [userProfile.first_name, userProfile.last_name].filter(Boolean).join(' ');
  };

  const selectableRecipients = localProfiles.filter((p) => p.id !== effectiveUserId);

  return (
    <div className="fade-in ic-wrap">
      <style>{chatStyles}</style>

      {/* Header & Empfänger-Auswahl */}
      <div className="ic-header">
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'var(--mgmt-blue, #0F3D6E)',
            }}
          >
            Interner Team-Chat
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--mgmt-muted, #475569)' }}>
            Workspace: {activeWorkspace?.name || 'SONAR HQ'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <label
            htmlFor="mgmt-chat-recipient"
            style={{ color: 'var(--mgmt-muted, #475569)', fontSize: '0.86rem', fontWeight: 600 }}
          >
            Senden an:
          </label>

          <select
            id="mgmt-chat-recipient"
            className="ic-select"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
          >
            <option value="all">Alle im Workspace</option>
            {selectableRecipients.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {[profile.first_name, profile.last_name].filter(Boolean).join(' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Nachrichten-Verlauf */}
      <div className="ic-feed">
        {messages.length === 0 ? (
          <div style={{ color: 'var(--mgmt-muted, #475569)', textAlign: 'center', marginTop: '3rem', fontSize: '0.9rem' }}>
            Noch keine Nachrichten in diesem Workspace vorhanden.
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = Boolean(effectiveUserId && msg.sender_id === effectiveUserId);
            const isRelevant =
              msg.recipient_id === null || msg.recipient_id === effectiveUserId || isMe;
            if (!isRelevant) return null;

            return (
              <div
                key={msg.id}
                className="fade-in"
                style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '80%' }}
              >
                <div
                  style={{
                    fontSize: '0.78rem',
                    color: 'var(--mgmt-muted, #475569)',
                    marginBottom: '0.3rem',
                    textAlign: isMe ? 'right' : 'left',
                  }}
                >
                  <strong style={{ color: 'var(--mgmt-text, #121722)' }}>{formatUser(msg.sender_id)}</strong>{' '}
                  {msg.recipient_id ? `an ${formatUser(msg.recipient_id)} (direkt)` : 'an Alle'}
                  {' · '}
                  {new Date(msg.created_at).toLocaleString('de-DE', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
                <div className={`ic-bubble ${isMe ? 'ic-bubble-me' : 'ic-bubble-other'}`}>
                  {msg.message}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {sendError && (
        <div
          role="alert"
          style={{
            padding: '0.65rem 1.75rem',
            backgroundColor: 'var(--mgmt-orange-soft, #FFF7ED)',
            borderTop: '1px solid var(--mgmt-orange, #C2410C)',
            color: 'var(--mgmt-orange, #C2410C)',
            fontSize: '0.84rem',
            fontWeight: 600,
          }}
        >
          Fehler beim Senden: {sendError}
        </div>
      )}

      {/* Eingabefeld */}
      <form onSubmit={handleSendMessage} className="ic-form">
        <input
          type="text"
          className="ic-input"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Nachricht tippen..."
        />
        <button
          type="submit"
          disabled={sending || !newMessage.trim()}
          className="ic-send"
          style={{ cursor: sending ? 'wait' : undefined }}
        >
          {sending ? 'Sendet...' : 'Senden'}
        </button>
      </form>
    </div>
  );
}
