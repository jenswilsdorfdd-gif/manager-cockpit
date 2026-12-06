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
    <div
      className="fade-in"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '75vh',
        backgroundColor: '#111827',
        borderRadius: '16px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
        borderTop: '4px solid #ec4899',
        overflow: 'hidden',
        color: '#f9fafb',
      }}
    >
      <style>{`
        .chat-input::placeholder {
          color: #e5e7eb !important;
          opacity: 0.9 !important;
        }
      `}</style>

      {/* Header & Empfänger-Auswahl */}
      <div
        style={{
          padding: '1.25rem 2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: '1.75rem',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              color: '#ec4899',
            }}
          >
            💬 Interner Team-Chat
          </h2>
          <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontFamily: 'monospace' }}>
            Workspace: {activeWorkspace?.name || 'SONAR HQ'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <label
            htmlFor="mgmt-chat-recipient"
            style={{ color: '#d1d5db', fontSize: '0.95rem', fontWeight: 600 }}
          >
            Senden an:
          </label>

          <select
            id="mgmt-chat-recipient"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            style={{
              padding: '0.6rem 1rem',
              borderRadius: '8px',
              backgroundColor: '#1f2937',
              color: '#ffffff',
              border: '2px solid #ec4899',
              outline: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.95rem',
            }}
          >
            <option value="all" style={{ backgroundColor: '#1f2937', color: '#ffffff' }}>
              Alle im Workspace
            </option>
            {selectableRecipients.map((profile) => (
              <option
                key={profile.id}
                value={profile.id}
                style={{ backgroundColor: '#1f2937', color: '#ffffff' }}
              >
                {[profile.first_name, profile.last_name].filter(Boolean).join(' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Nachrichten-Verlauf */}
      <div
        style={{
          flex: 1,
          padding: '1.75rem 2rem',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
        }}
      >
        {messages.length === 0 ? (
          <div style={{ color: '#9ca3af', textAlign: 'center', marginTop: '3rem' }}>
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
                    fontSize: '0.82rem',
                    color: '#9ca3af',
                    marginBottom: '0.35rem',
                    textAlign: isMe ? 'right' : 'left',
                  }}
                >
                  {formatUser(msg.sender_id)}{' '}
                  {msg.recipient_id ? `→ direkt an ${formatUser(msg.recipient_id)}` : '→ an Alle'}
                  {' • '}
                  {new Date(msg.created_at).toLocaleString('de-DE', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
                <div
                  style={{
                    padding: '1rem 1.4rem',
                    backgroundColor: isMe ? '#ec4899' : '#1f2937',
                    color: '#ffffff',
                    fontSize: '1.02rem',
                    lineHeight: 1.5,
                    borderRadius: '16px',
                    borderBottomRightRadius: isMe ? '4px' : '16px',
                    borderBottomLeftRadius: !isMe ? '4px' : '16px',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.15)',
                    whiteSpace: 'pre-wrap',
                  }}
                >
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
            padding: '0.6rem 2rem',
            backgroundColor: 'rgba(239, 68, 68, 0.15)',
            borderTop: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#fca5a5',
            fontSize: '0.85rem',
          }}
        >
          Fehler beim Senden: {sendError}
        </div>
      )}

      {/* Eingabefeld */}
      <form
        onSubmit={handleSendMessage}
        style={{
          padding: '1.25rem 2rem',
          backgroundColor: 'rgba(255, 255, 255, 0.02)',
          display: 'flex',
          gap: '1rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.06)',
        }}
      >
        <input
          type="text"
          className="chat-input"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Nachricht tippen..."
          style={{
            flex: 1,
            padding: '1rem 1.25rem',
            borderRadius: '12px',
            backgroundColor: '#1f2937',
            color: '#ffffff',
            fontSize: '1rem',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={sending || !newMessage.trim()}
          className="hover-scale"
          style={{
            padding: '0 1.75rem',
            backgroundColor: '#be185d',
            color: 'white',
            border: 'none',
            borderRadius: '12px',
            cursor: sending ? 'wait' : 'pointer',
            fontWeight: 'bold',
            fontSize: '1rem',
            opacity: sending || !newMessage.trim() ? 0.6 : 1,
          }}
        >
          {sending ? 'Sendet...' : 'Senden'}
        </button>
      </form>
    </div>
  );
}