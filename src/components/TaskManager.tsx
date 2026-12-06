import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { supabase } from '../supabase';
import { HQ_WORKSPACE_ID, useManagement } from '../lib/managementContext';

export interface ManagementTask {
  id: string;
  workspace_id: string;
  title: string;
  description: string | null;
  assigned_to: string | null;
  status: string | null;
  priority: string | null;
  due_date: string | null;
  reminder_at: string | null;
  source_organ: string | null;
  source_ref_id: string | null;
  actor_id: string | null;
  actor_email: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface AssigneeOption {
  key: string;
  userId: string | null;
  label: string;
}

const PRIO_META: Record<string, { label: string; bg: string; color: string }> = {
  critical: { label: 'Kritisch', bg: 'rgba(244,63,94,0.22)', color: '#fda4af' },
  high: { label: 'Hoch', bg: 'rgba(249,115,22,0.22)', color: '#fdba74' },
  normal: { label: 'Normal', bg: 'rgba(56,189,248,0.16)', color: '#7dd3fc' },
  low: { label: 'Niedrig', bg: 'rgba(156,163,175,0.16)', color: '#d1d5db' },
};

const STATUS_META: Record<string, { label: string; color: string }> = {
  open: { label: 'Offen', color: '#fbbf24' },
  in_progress: { label: 'In Arbeit', color: '#38bdf8' },
  waiting: { label: 'Wiedervorlage', color: '#c084fc' },
  done: { label: 'Erledigt', color: '#4ade80' },
};

const ORGAN_LABELS: Record<string, string> = {
  managercockpit: 'HQ / Managercockpit',
  cockpit: 'SONAR Cockpit / Mail',
  foerdercockpit: 'SONAR Fördercockpit',
  epicstay: 'EpicStay',
  radar: 'SONAR Radar',
};

const styles = `
  .tm-wrap { padding: 2rem; background: #111827; border-radius: 16px; min-height: 72vh; color: #f9fafb; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.5); border-top: 4px solid #f43f5e; }
  .tm-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.85rem; }
  .tm-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.8rem; margin: 1.35rem 0; }
  .tm-kpi { text-align: left; padding: 0.9rem 1.05rem; border-radius: 12px; background: rgba(31,41,55,0.6); border: 1px solid rgba(255,255,255,0.08); color: #f9fafb; cursor: pointer; }
  .tm-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 0.7rem; margin-bottom: 1.2rem; }
  .tm-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(205px, 1fr)); gap: 0.8rem; }
  .tm-in { width: 100%; padding: 0.6rem 0.8rem; border-radius: 8px; background: #0b0f19; color: #f9fafb; border: 1px solid rgba(255,255,255,0.16); font-size: 0.88rem; box-sizing: border-box; }
  .tm-lbl { display: block; font-size: 0.76rem; color: #d1d5db; margin-bottom: 0.25rem; font-weight: 600; }
  .tm-btn { padding: 0.55rem 0.95rem; border-radius: 8px; font-weight: 600; font-size: 0.85rem; cursor: pointer; border: 1px solid rgba(255,255,255,0.14); background: #1f2937; color: #e5e7eb; }
  .tm-btn-pri { background: #f43f5e; color: #fff; border: none; font-weight: 700; }
  .tm-chip { padding: 0.3rem 0.62rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600; cursor: pointer; background: #111827; color: #d1d5db; border: 1px solid rgba(255,255,255,0.14); }
  .tm-card { padding: 1.05rem 1.2rem; border-radius: 12px; background: #1f2937; border: 1px solid rgba(255,255,255,0.07); display: flex; flex-direction: column; gap: 0.55rem; }
  .tm-in:focus-visible, .tm-btn:focus-visible, .tm-chip:focus-visible, .tm-kpi:focus-visible { outline: 2px solid #00E5FF !important; outline-offset: 2px !important; }
`;

export default function TaskManager({ onDataChanged }: { onDataChanged?: () => void }) {
  const { activeWorkspaceId, activeWorkspace, actorId, actorEmail, actorName, teamProfiles } = useManagement();
  const wsId = activeWorkspaceId || HQ_WORKSPACE_ID;

  const [tasks, setTasks] = useState<ManagementTask[]>([]);
  const [assignees, setAssignees] = useState<AssigneeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('active');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [organFilter, setOrganFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('normal');
  const [status, setStatus] = useState('open');
  const [selectedAssigneeKey, setSelectedAssigneeKey] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [sourceOrgan, setSourceOrgan] = useState('managercockpit');
  const [sourceRefId, setSourceRefId] = useState('');

  const logAudit = useCallback(async (action: string, entityId: string | null, summary: string) => {
    try {
      await supabase.from('management_audit_log').insert([{
        workspace_id: wsId, actor_id: actorId, actor_email: actorEmail || null,
        actor_name: actorName || null, domain: 'tasks', action, entity_type: 'task', entity_id: entityId, summary,
      }]);
    } catch { /* Audit blockiert keine Aktion */ }
  }, [wsId, actorId, actorEmail, actorName]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [tRes, mRes] = await Promise.all([
        supabase.from('tasks').select('*').eq('workspace_id', wsId)
          .order('due_date', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: false }),
        supabase.from('management_workspace_members').select('user_id, email, display_name')
          .eq('workspace_id', wsId).eq('is_active', true),
      ]);
      if (tRes.error) throw tRes.error;
      setTasks((tRes.data as ManagementTask[]) || []);

      const map = new Map<string, AssigneeOption>();
      for (const m of mRes.data || []) {
        const key = m.user_id || `email:${String(m.email).toLowerCase()}`;
        if (!map.has(key)) {
          map.set(key, { key, userId: m.user_id || null, label: `${m.display_name}${m.user_id ? '' : ' (Login offen)'}` });
        }
      }
      for (const p of teamProfiles) {
        if (!map.has(p.id)) {
          map.set(p.id, { key: p.id, userId: p.id, label: [p.first_name, p.last_name].filter(Boolean).join(' ') });
        }
      }
      setAssignees(Array.from(map.values()));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Aufgaben konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, [wsId, teamProfiles]);

  useEffect(() => { loadData(); }, [loadData]);

  const resetForm = () => {
    setEditingId(null); setTitle(''); setDescription(''); setPriority('normal'); setStatus('open');
    setSelectedAssigneeKey(actorId || ''); setDueDate(''); setReminderDate('');
    setSourceOrgan('managercockpit'); setSourceRefId(''); setShowForm(false);
  };

  const openEditForm = (t: ManagementTask) => {
    setEditingId(t.id); setTitle(t.title); setDescription(t.description || '');
    setPriority(t.priority || 'normal'); setStatus(t.status || 'open');
    setSelectedAssigneeKey(t.assigned_to || '');
    setDueDate(t.due_date ? String(t.due_date).slice(0, 10) : '');
    setReminderDate(t.reminder_at ? String(t.reminder_at).slice(0, 10) : '');
    setSourceOrgan(t.source_organ || 'managercockpit'); setSourceRefId(t.source_ref_id || '');
    setShowForm(true);
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setErrorMsg(null);

    const chosen = assignees.find((a) => a.key === selectedAssigneeKey);
    const uid = chosen ? chosen.userId : selectedAssigneeKey || null;
    const cleanLabel = chosen ? chosen.label.replace(' (Login offen)', '') : '';
    const finalDesc = chosen && !chosen.userId && !description.includes(cleanLabel)
      ? `[Zuständig: ${cleanLabel}]\n${description}`.trim()
      : description.trim() || null;

    const payload = {
      workspace_id: wsId, title: title.trim(), description: finalDesc, priority, status,
      assigned_to: uid && /^[0-9a-f-]{36}$/i.test(uid) ? uid : null,
      due_date: dueDate ? new Date(`${dueDate}T18:00:00`).toISOString() : null,
      reminder_at: reminderDate ? new Date(`${reminderDate}T08:00:00`).toISOString() : null,
      source_organ: sourceOrgan, source_ref_id: sourceRefId.trim() || null,
      actor_id: actorId, actor_email: actorEmail || null, updated_at: new Date().toISOString(),
    };

    try {
      if (editingId) {
        const { error } = await supabase.from('tasks').update(payload).eq('id', editingId);
        if (error) throw error;
        await logAudit('update_task', editingId, `Aufgabe aktualisiert: "${payload.title}"`);
      } else {
        const { data, error } = await supabase.from('tasks').insert([payload]).select('id').single();
        if (error) throw error;
        await logAudit('create_task', data?.id || null, `Neue Aufgabe angelegt: "${payload.title}"`);
      }
      resetForm();
      await loadData();
      onDataChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Speichern fehlgeschlagen.');
    } finally {
      setSaving(false);
    }
  };

  const patchTask = async (t: ManagementTask, fields: Record<string, unknown>, act: string, msg: string) => {
    const { error } = await supabase.from('tasks').update({
      ...fields, actor_id: actorId, actor_email: actorEmail || null, updated_at: new Date().toISOString(),
    }).eq('id', t.id);
    if (!error) {
      await logAudit(act, t.id, msg);
      await loadData();
      onDataChanged?.();
    }
  };

  const snoozeTask = (t: ManagementTask, days: number) => {
    const d = new Date(); d.setDate(d.getDate() + days); d.setHours(8, 0, 0, 0);
    patchTask(t, { status: 'waiting', reminder_at: d.toISOString() }, 'snooze_task', `Wiedervorlage +${days}T: "${t.title}"`);
  };

  const deleteTask = async (t: ManagementTask) => {
    if (!window.confirm(`Aufgabe "${t.title}" wirklich löschen?`)) return;
    const { error } = await supabase.from('tasks').delete().eq('id', t.id);
    if (!error) {
      await logAudit('delete_task', t.id, `Aufgabe gelöscht: "${t.title}"`);
      await loadData();
      onDataChanged?.();
    }
  };

  const nowMs = Date.now();
  const isOverdue = (t: ManagementTask) => t.status !== 'done' && Boolean(t.due_date && new Date(t.due_date).getTime() < nowMs);
  const isReminderDue = (t: ManagementTask) => t.status !== 'done' && Boolean(t.reminder_at && new Date(t.reminder_at).getTime() <= nowMs);

  const activeCount = tasks.filter((t) => t.status !== 'done').length;
  const overdueCount = tasks.filter(isOverdue).length;
  const reminderCount = tasks.filter(isReminderDue).length;
  const externalCount = tasks.filter((t) => t.status !== 'done' && t.source_organ && t.source_organ !== 'managercockpit').length;

  const filtered = tasks.filter((t) => {
    const st = t.status || 'open';
    if (statusFilter === 'active' && st === 'done') return false;
    if (statusFilter === 'overdue' && !isOverdue(t)) return false;
    if (statusFilter === 'reminders' && !isReminderDue(t)) return false;
    if (['open', 'in_progress', 'waiting', 'done'].includes(statusFilter) && st !== statusFilter) return false;
    if (assigneeFilter === 'mine' && t.assigned_to !== actorId) return false;
    if (assigneeFilter !== 'all' && assigneeFilter !== 'mine' && t.assigned_to !== assigneeFilter) return false;
    if (organFilter !== 'all' && (t.source_organ || 'managercockpit') !== organFilter) return false;
    if (searchQuery.trim() && !`${t.title} ${t.description || ''} ${t.source_ref_id || ''}`.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const assigneeLabel = (uid: string | null) => {
    if (!uid) return 'Offen im Team';
    const found = assignees.find((a) => a.userId === uid);
    return found ? found.label.replace(' (Login offen)', '') : 'Teammitglied';
  };

  return (
    <div className="fade-in tm-wrap">
      <style>{styles}</style>

      <div className="tm-between">
        <div>
          <h2 style={{ margin: 0, color: '#f43f5e', fontSize: '1.7rem' }}>📋 Aufgaben &amp; Wiedervorlagen</h2>
          <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontFamily: 'monospace' }}>
            Workspace: {activeWorkspace?.name || 'SONAR HQ'} • Live-Steuerung mit Actor-Audit
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button type="button" className="tm-btn" onClick={loadData}>↻ Aktualisieren</button>
          <button type="button" className="tm-btn tm-btn-pri" onClick={() => { if (showForm) resetForm(); else { resetForm(); setShowForm(true); } }}>
            {showForm ? '✕ Schließen' : '+ Neue Aufgabe'}
          </button>
        </div>
      </div>

      <div className="tm-kpis">
        {[
          { key: 'active', label: 'Offen / Aktiv', val: activeCount, accent: '#38bdf8' },
          { key: 'overdue', label: 'Überfällig', val: overdueCount, accent: '#f43f5e' },
          { key: 'reminders', label: 'Wiedervorlage fällig', val: reminderCount, accent: '#c084fc' },
          { key: 'done', label: 'Erledigt', val: tasks.length - activeCount, accent: '#4ade80' },
        ].map((c) => (
          <button key={c.key} type="button" className="tm-kpi"
            style={{ background: statusFilter === c.key ? '#1f2937' : undefined, borderColor: statusFilter === c.key ? c.accent : undefined }}
            onClick={() => setStatusFilter(c.key)}>
            <div style={{ fontSize: '0.75rem', color: '#9ca3af', textTransform: 'uppercase' }}>{c.label}</div>
            <div style={{ fontSize: '1.55rem', fontWeight: 800, color: c.accent, marginTop: '0.2rem' }}>{c.val}</div>
          </button>
        ))}
      </div>

      {externalCount > 0 && (
        <div style={{ marginBottom: '1.1rem', padding: '0.65rem 1rem', borderRadius: '10px', background: 'rgba(6,182,212,0.12)', border: '1px solid rgba(6,182,212,0.35)', fontSize: '0.84rem', color: '#a5f3fc' }}>
          🔗 <strong>{externalCount}</strong> aktive Aufgabe(n) aus angebundenen Organen (Cockpit / Fördercockpit / EpicStay).
        </div>
      )}

      {errorMsg && (
        <div role="alert" style={{ marginBottom: '1.1rem', padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(239,68,68,0.18)', border: '1px solid rgba(239,68,68,0.45)', color: '#fca5a5', fontSize: '0.88rem' }}>
          {errorMsg}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSaveTask} style={{ marginBottom: '1.5rem', padding: '1.3rem', borderRadius: '12px', background: '#1f2937', border: '1px solid rgba(244,63,94,0.45)', display: 'grid', gap: '0.9rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#fda4af' }}>
            {editingId ? 'Aufgabe bearbeiten' : 'Neue Aufgabe / Wiedervorlage erfassen'}
          </h3>
          <div className="tm-grid">
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="tm-lbl">Aufgaben-Titel *</label>
              <input type="text" required className="tm-in" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z.B. Rückruf Fördermandant / Silber-Slot freigeben..." />
            </div>
            <div>
              <label className="tm-lbl">Zuständigkeit</label>
              <select className="tm-in" value={selectedAssigneeKey} onChange={(e) => setSelectedAssigneeKey(e.target.value)}>
                <option value="">Offen im Team (Alle)</option>
                {assignees.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              </select>
            </div>
            <div>
              <label className="tm-lbl">Priorität</label>
              <select className="tm-in" value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="low">Niedrig</option>
                <option value="normal">Normal</option>
                <option value="high">Hoch</option>
                <option value="critical">Kritisch / Frist</option>
              </select>
            </div>
            <div>
              <label className="tm-lbl">Status</label>
              <select className="tm-in" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="open">Offen</option>
                <option value="in_progress">In Arbeit</option>
                <option value="waiting">Wiedervorlage / Wartet</option>
                <option value="done">Erledigt</option>
              </select>
            </div>
            <div>
              <label className="tm-lbl">Fällig am</label>
              <input type="date" className="tm-in" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div>
              <label className="tm-lbl">Wiedervorlage am</label>
              <input type="date" className="tm-in" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} />
            </div>
            <div>
              <label className="tm-lbl">Herkunfts-Organ</label>
              <select className="tm-in" value={sourceOrgan} onChange={(e) => setSourceOrgan(e.target.value)}>
                {Object.entries(ORGAN_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
              </select>
            </div>
            <div>
              <label className="tm-lbl">Akten- / Vorgangs-Referenz</label>
              <input type="text" className="tm-in" value={sourceRefId} onChange={(e) => setSourceRefId(e.target.value)} placeholder="z.B. AB-00012 / Ticket" />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="tm-lbl">Details / Notizen / Mail-Auszug</label>
              <textarea rows={3} className="tm-in" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Hintergrundinfos, Rückrufnummer oder übergebener Korrespondenz-Hinweis..." />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
            <button type="button" className="tm-btn" onClick={resetForm}>Abbrechen</button>
            <button type="submit" disabled={saving} className="tm-btn tm-btn-pri">
              {saving ? 'Speichert...' : editingId ? 'Änderungen speichern' : 'Aufgabe speichern'}
            </button>
          </div>
        </form>
      )}

      <div className="tm-filters">
        <input type="search" className="tm-in" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="🔍 Titel, Text oder Referenz suchen..." />
        <select className="tm-in" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="active">Alle aktiven Aufgaben</option>
          <option value="open">Nur Offen</option>
          <option value="in_progress">Nur In Arbeit</option>
          <option value="waiting">Nur Wiedervorlage</option>
          <option value="overdue">Nur Überfällig</option>
          <option value="done">Erledigte Aufgaben</option>
        </select>
        <select className="tm-in" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
          <option value="all">Alle Zuständigkeiten</option>
          {actorId && <option value="mine">Nur mir zugewiesen</option>}
          {assignees.filter((a) => a.userId).map((a) => <option key={a.key} value={a.userId!}>{a.label}</option>)}
        </select>
        <select className="tm-in" value={organFilter} onChange={(e) => setOrganFilter(e.target.value)}>
          <option value="all">Alle Quellen / Organe</option>
          {Object.entries(ORGAN_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
        </select>
      </div>

      {loading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: '#9ca3af' }}>Lade Aufgaben...</div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: '#9ca3af', background: 'rgba(31,41,55,0.4)', borderRadius: '12px' }}>
          Keine Aufgaben in dieser Filteransicht vorhanden.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {filtered.map((t) => {
            const prio = PRIO_META[t.priority || 'normal'] || PRIO_META.normal;
            const st = STATUS_META[t.status || 'open'] || STATUS_META.open;
            const overdue = isOverdue(t);

            return (
              <div key={t.id} className="tm-card" style={{ borderLeft: `4px solid ${overdue ? '#ef4444' : st.color}` }}>
                <div className="tm-between">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ padding: '0.18rem 0.55rem', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, background: prio.bg, color: prio.color }}>{prio.label}</span>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: st.color }}>● {st.label}</span>
                    {overdue && <span style={{ padding: '0.18rem 0.55rem', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 800, background: 'rgba(239,68,68,0.22)', color: '#fca5a5' }}>⚠ ÜBERFÄLLIG</span>}
                    <span style={{ fontSize: '0.75rem', color: '#9ca3af', fontFamily: 'monospace' }}>
                      {ORGAN_LABELS[t.source_organ || 'managercockpit'] || t.source_organ}
                      {t.source_ref_id ? ` • Ref: ${t.source_ref_id}` : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#d1d5db' }}>
                    👤 <strong>{assigneeLabel(t.assigned_to)}</strong>
                    {t.due_date && <span style={{ marginLeft: '0.7rem', color: overdue ? '#fca5a5' : '#9ca3af' }}>📅 {new Date(t.due_date).toLocaleDateString('de-DE')}</span>}
                    {t.reminder_at && <span style={{ marginLeft: '0.7rem', color: '#d8b4fe' }}>⏰ WV: {new Date(t.reminder_at).toLocaleDateString('de-DE')}</span>}
                  </div>
                </div>

                <div style={{ fontSize: '1.03rem', fontWeight: 700, color: t.status === 'done' ? '#9ca3af' : '#fff', textDecoration: t.status === 'done' ? 'line-through' : 'none' }}>
                  {t.title}
                </div>
                {t.description && <div style={{ fontSize: '0.88rem', color: '#d1d5db', whiteSpace: 'pre-wrap' }}>{t.description}</div>}

                <div className="tm-between" style={{ paddingTop: '0.42rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  <span style={{ fontSize: '0.72rem', color: '#6b7280' }}>Actor: {t.actor_email || 'System'}</span>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {t.status !== 'done' ? (
                      <>
                        {t.status !== 'in_progress' && (
                          <button type="button" className="tm-chip" style={{ color: '#7dd3fc' }} onClick={() => patchTask(t, { status: 'in_progress' }, 'status_change', `In Arbeit: "${t.title}"`)}>▶ In Arbeit</button>
                        )}
                        <button type="button" className="tm-chip" style={{ color: '#d8b4fe' }} onClick={() => snoozeTask(t, 2)}>⏰ WV +2T</button>
                        <button type="button" className="tm-chip" style={{ color: '#d8b4fe' }} onClick={() => snoozeTask(t, 7)}>⏰ WV +7T</button>
                        <button type="button" className="tm-chip" style={{ color: '#86efac', fontWeight: 700 }} onClick={() => patchTask(t, { status: 'done' }, 'status_change', `Erledigt: "${t.title}"`)}>✓ Erledigt</button>
                      </>
                    ) : (
                      <button type="button" className="tm-chip" style={{ color: '#fbbf24' }} onClick={() => patchTask(t, { status: 'open' }, 'status_change', `Wieder geöffnet: "${t.title}"`)}>↺ Wieder öffnen</button>
                    )}
                    <button type="button" className="tm-chip" onClick={() => openEditForm(t)}>✎ Bearbeiten</button>
                    <button type="button" className="tm-chip" style={{ color: '#fca5a5' }} onClick={() => deleteTask(t)}>🗑</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
