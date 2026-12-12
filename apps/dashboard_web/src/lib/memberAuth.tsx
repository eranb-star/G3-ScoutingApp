import { clearOfflineAccess, readOfflineAccess } from "./offlineCompetitionAccess";
import {stopAutoCheckout,reconcileAutoCheckout} from './autoCheckout';
import { getQaTestSession } from "./qaTestSession";
import { QaTestBanner } from "../components/QaTestAccounts";
import { Fragment, createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../supabase";
import { Capacitor } from "@capacitor/core";
import {registerDevicePush} from "./pushRegistration";



export type TeamRole = "member" | "team_leader" | "mentor" | "limited_mentor" | "admin";

export type MemberProfile = {
  id: string;
  email: string;
  display_name: string;
  role: TeamRole;
  subteam: string | null;
  subteams: string[];
  leader_subteams: string[];
  active: boolean;
  must_change_password: boolean;
  language?: "en" | "he";
};

type MemberAuthState = {
  loading: boolean;
  session: Session | null;
  profile: MemberProfile | null;
  profileError: string;
  refreshProfile: () => Promise<void>;
};

const MemberAuthContext = createContext<MemberAuthState | null>(null);

export function MemberAuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [profileError, setProfileError] = useState("");
  const profileRef = useRef<MemberProfile | null>(null);
  const requestRef = useRef(0);

  const loadProfile = async (activeSession: Session | null, _clearExisting = false) => {
    void reconcileAutoCheckout(activeSession?.user.id??null).catch(()=>{});
    const requestId = ++requestRef.current;
    setSession(activeSession);
    setProfileError("");
    if (!activeSession?.user) {
      profileRef.current = null;
      setProfile(null);
      setLoading(false);
      return;
    }
    const qa = getQaTestSession();
    if (qa && activeSession.user.id !== qa.targetId) {
      setProfile(null);
      setProfileError('QA session identity mismatch. Return to admin and start again.');
      setLoading(false);
      return;
    }
    if (profileRef.current?.id !== activeSession.user.id) {
      setLoading(true);
      profileRef.current = null;
      setProfile(null);
    }

    let result;
    try { result = await supabase
      .from("team_members")
      .select("id,email,display_name,role,subteam,subteams,leader_subteams,active,must_change_password,language")
      .eq("id", activeSession.user.id)
      .abortSignal(AbortSignal.timeout(12000))
      .maybeSingle();
    } catch (error) { result = {data:null,error:{message:error instanceof Error?error.message:"Profile request failed"}}; }
    const {data,error}=result;

    if (requestId !== requestRef.current) return;
    if (error) {
      setProfileError(error.message);
      setLoading(false);
      return;
    }
    if (!data) {
      clearOfflineAccess();
      profileRef.current = null;
      setProfile(null);
      setProfileError("This account is not connected to an approved G3 team member.");
      setLoading(false);
      return;
    }
    if (!data.active || data.must_change_password || (readOfflineAccess() && readOfflineAccess()?.memberId !== data.id)) clearOfflineAccess();
    // Admin-issued QA login does not use or change the account's temporary password.
    profileRef.current = { ...data, must_change_password: qa ? false : data.must_change_password } as MemberProfile;
    setProfile(profileRef.current);
    setLoading(false);
  };

  const refreshProfile = async () => {
    try { const { data, error } = await Promise.race([supabase.auth.getSession(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Session check timed out")), 12000))]);
    if(error)throw error;
    await loadProfile(data.session);
    } catch {setProfileError("Unable to verify your session. Reconnect and retry.");setLoading(false);}
  };

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      await loadProfile(data.session, true);
    }).catch(()=>{if(alive){setProfileError("Unable to verify your session. Reconnect and retry.");setLoading(false);}});

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      window.setTimeout(async () => {
        if (!alive) return;
        if (event === "SIGNED_OUT") {
          clearOfflineAccess();
          void stopAutoCheckout().catch(()=>{});
          // Remove private build drafts from shared workshop devices on explicit logout.
          try {
            for (const key of Object.keys(sessionStorage)) {
              if (key.startsWith("g3-build-scope-draft:") || key.startsWith("g3-build-preparation-draft:") || key.startsWith("g3-software-review-draft:")) sessionStorage.removeItem(key);
            }
          } catch { /* Storage may be disabled by the browser. */ }
          await loadProfile(null, true);
        }
        else { if(event === "SIGNED_IN" && profileRef.current?.id !== nextSession?.user.id) void stopAutoCheckout().catch(()=>{}); await loadProfile(nextSession, event === "SIGNED_IN" && profileRef.current?.id !== nextSession?.user.id); }
      }, 0);
    });
    const reconnect=()=>{void refreshProfile();};
    window.addEventListener("online",reconnect);
    return () => {
      window.removeEventListener("online",reconnect);
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (getQaTestSession() || !profile?.active || profile.must_change_password || Capacitor.getPlatform() !== "android") return;
    const id=profile.id;const register=()=>{if(document.visibilityState==="visible")void registerDevicePush(id);};
    register();document.addEventListener("visibilitychange",register);
    return()=>document.removeEventListener("visibilitychange",register);
  }, [profile?.id, profile?.active, profile?.must_change_password]);

  useEffect(() => {
    if (!profile?.active) return;
    const channel=supabase.channel('g3-own-membership:'+profile.id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'team_members',filter:'id=eq.'+profile.id},()=>void refreshProfile()).subscribe();
    const refresh=()=>{if(document.visibilityState==='visible')void refreshProfile();};
    document.addEventListener('visibilitychange',refresh);
    return()=>{void supabase.removeChannel(channel);document.removeEventListener('visibilitychange',refresh);};
  },[profile?.id,profile?.active]);

  useEffect(() => {
    if (!profile?.active) return;
    const url = new URL(window.location.href), actionId = url.searchParams.get("g3Action");
    if (!actionId) return;
    const now = new Date().toISOString();
    void supabase.from("team_action_states").upsert({ action_id: actionId, member_id: profile.id, status: "acknowledged", acknowledged_at: now, snoozed_until: null, updated_at: now }, { onConflict: "action_id,member_id" }).then(() => window.dispatchEvent(new Event("g3-actions-changed")));
    url.searchParams.delete("g3Action");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [profile?.id, profile?.active]);

  const value = useMemo(
    () => ({ loading, session, profile, profileError, refreshProfile }),
    [loading, session, profile, profileError]
  );
  // Drop mounted private results when identity, role or team scope changes.
  return <MemberAuthContext.Provider value={value}><QaTestBanner />{children}</MemberAuthContext.Provider>;
}

export function useMemberAuth() {
  const value = useContext(MemberAuthContext);
  if (!value) throw new Error("useMemberAuth must be used inside MemberAuthProvider");
  return value;
}

// Keep private online screens scoped without remounting an unsaved offline form on reconnect.
export function MemberScopeBoundary({children}:{children:React.ReactNode}) {
 const {profile}=useMemberAuth();
 const key=JSON.stringify([profile?.id,profile?.role,profile?.active,profile?.subteam,profile?.subteams,profile?.leader_subteams]);
 return <Fragment key={key}>{children}</Fragment>;
}
