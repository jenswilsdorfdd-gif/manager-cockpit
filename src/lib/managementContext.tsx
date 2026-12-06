import {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback,
    type ReactNode,
  } from 'react';
  import { supabase } from '../supabase';
  
  export const HQ_WORKSPACE_ID = '00000000-0000-0000-0000-000000000001';
  export const EPICSTAY_WORKSPACE_ID = '00000000-0000-0000-0000-000000000002';
  
  export interface ManagementWorkspaceInfo {
    id: string;
    slug: string;
    name: string;
    workspace_type: 'hq' | 'partner_org' | 'saas_customer';
    is_hq: boolean;
    partner_ref_code: string | null;
    plan_tier: string;
    license_status: string;
    member_role: string;
    responsibility_focus?: string | null;
  }
  
  export interface WorkspaceMemberProfile {
    id: string;
    first_name: string;
    last_name?: string | null;
  }
  
  interface ManagementContextValue {
    loading: boolean;
    authenticated: boolean;
    authorized: boolean;
    isSuperAdmin: boolean;
    actorId: string | null;
    actorEmail: string;
    actorName: string;
    workspaces: ManagementWorkspaceInfo[];
    activeWorkspaceId: string;
    setActiveWorkspaceId: (id: string) => void;
    activeWorkspace: ManagementWorkspaceInfo | null;
    isHqWorkspace: boolean;
    teamProfiles: WorkspaceMemberProfile[];
    refreshContext: () => Promise<void>;
  }
  
  const ManagementContext = createContext<ManagementContextValue>({
    loading: true,
    authenticated: false,
    authorized: false,
    isSuperAdmin: false,
    actorId: null,
    actorEmail: '',
    actorName: '',
    workspaces: [],
    activeWorkspaceId: HQ_WORKSPACE_ID,
    setActiveWorkspaceId: () => undefined,
    activeWorkspace: null,
    isHqWorkspace: false,
    teamProfiles: [],
    refreshContext: async () => undefined,
  });
  
  export function ManagementProvider({ children }: { children: ReactNode }) {
    const [loading, setLoading] = useState(true);
    const [authenticated, setAuthenticated] = useState(false);
    const [authorized, setAuthorized] = useState(false);
    const [isSuperAdmin, setIsSuperAdmin] = useState(false);
    const [actorId, setActorId] = useState<string | null>(null);
    const [actorEmail, setActorEmail] = useState('');
    const [actorName, setActorName] = useState('');
    const [workspaces, setWorkspaces] = useState<ManagementWorkspaceInfo[]>([]);
    const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(HQ_WORKSPACE_ID);
    const [teamProfiles, setTeamProfiles] = useState<WorkspaceMemberProfile[]>([]);
  
    const loadTeamProfiles = useCallback(async (wsId: string) => {
      try {
        const { data: members } = await supabase
          .from('management_workspace_members')
          .select('user_id, display_name, is_active')
          .eq('workspace_id', wsId)
          .eq('is_active', true);
  
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, first_name, last_name')
          .order('first_name', { ascending: true });
  
        const mapById = new Map<string, WorkspaceMemberProfile>();
        if (Array.isArray(profs)) {
          for (const p of profs) {
            mapById.set(p.id, p);
          }
        }
  
        if (Array.isArray(members)) {
          for (const m of members) {
            if (m.user_id && !mapById.has(m.user_id)) {
              const parts = String(m.display_name || 'Team').trim().split(' ');
              mapById.set(m.user_id, {
                id: m.user_id,
                first_name: parts[0] || 'Team',
                last_name: parts.slice(1).join(' ') || null,
              });
            }
          }
        }
  
        setTeamProfiles(Array.from(mapById.values()));
      } catch {
        setTeamProfiles([]);
      }
    }, []);
  
    const refreshContext = useCallback(async () => {
      setLoading(true);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
  
        if (!session?.user) {
          setAuthenticated(false);
          setAuthorized(false);
          setIsSuperAdmin(false);
          setActorId(null);
          setActorEmail('');
          setActorName('');
          setWorkspaces([]);
          setLoading(false);
          return;
        }
  
        setAuthenticated(true);
  
        const { data, error } = await supabase.rpc('get_my_management_workspace_context');
        if (error || !data || !data.authenticated || !data.authorized) {
          setAuthorized(false);
          setIsSuperAdmin(false);
          setActorId(session.user.id);
          setActorEmail(String(session.user.email || '').toLowerCase());
          setActorName(String(session.user.email || 'Unbekannt'));
          setWorkspaces([]);
          setLoading(false);
          return;
        }
  
        const wsList: ManagementWorkspaceInfo[] = Array.isArray(data.workspaces)
          ? data.workspaces
          : [];
        const defaultId = String(
          data.default_workspace_id || wsList[0]?.id || HQ_WORKSPACE_ID
        );
  
        setAuthorized(true);
        setIsSuperAdmin(Boolean(data.is_super_admin));
        setActorId(String(data.actor_id || session.user.id));
        setActorEmail(String(data.actor_email || session.user.email || ''));
        setActorName(String(data.actor_name || session.user.email || ''));
        setWorkspaces(wsList);
  
        setActiveWorkspaceId((prev) =>
          wsList.some((w) => w.id === prev) ? prev : defaultId
        );
      } catch (err) {
        console.error('Fehler beim Laden des Management-Kontexts:', err);
        setAuthorized(false);
      } finally {
        setLoading(false);
      }
    }, []);
  
    useEffect(() => {
      refreshContext();
  
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(() => {
        refreshContext();
      });
  
      return () => subscription.unsubscribe();
    }, [refreshContext]);
  
    useEffect(() => {
      if (authorized && activeWorkspaceId) {
        loadTeamProfiles(activeWorkspaceId);
      }
    }, [authorized, activeWorkspaceId, loadTeamProfiles]);
  
    const activeWorkspace =
      workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;
    const isHqWorkspace = Boolean(activeWorkspace?.is_hq || activeWorkspaceId === HQ_WORKSPACE_ID);
  
    return (
      <ManagementContext.Provider
        value={{
          loading,
          authenticated,
          authorized,
          isSuperAdmin,
          actorId,
          actorEmail,
          actorName,
          workspaces,
          activeWorkspaceId,
          setActiveWorkspaceId,
          activeWorkspace,
          isHqWorkspace,
          teamProfiles,
          refreshContext,
        }}
      >
        {children}
      </ManagementContext.Provider>
    );
  }
  
  export function useManagement() {
    return useContext(ManagementContext);
  }