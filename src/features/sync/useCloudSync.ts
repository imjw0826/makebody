import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authMessage, getClient, supabaseRemote, syncConfigured } from "./cloud";
import { createSyncEngine } from "./engine";
import { onLocalChange } from "./events";

type Status = "idle" | "syncing" | "error";
export interface CloudSync {
  configured: boolean;
  /** 세션을 확인하는 중이면 true */
  loading: boolean;
  email: string | null;
  status: Status;
  error: string;
  lastSyncedAt: string | null;
  signIn(email: string, password: string): Promise<string | null>;
  /** 가입 뒤 확인 메일이 필요하면 안내 문구를, 실패하면 오류 문구를 돌려줍니다. */
  signUp(email: string, password: string): Promise<{ error?: string; notice?: string }>;
  signOut(): Promise<void>;
  syncNow(): void;
}

const PUSH_DELAY = 1500;
const FOCUS_GAP = 15_000;

export function useCloudSync(): CloudSync {
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(syncConfigured);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const engine = useRef<ReturnType<typeof createSyncEngine> | null>(null);
  const lastRun = useRef(0);

  useEffect(() => {
    if (!syncConfigured) return;
    let alive = true;
    let unsubscribe = () => {};
    getClient()
      .then(async (client) => {
        if (!alive) return;
        engine.current = createSyncEngine(supabaseRemote(client));
        setSupabase(client);
        const { data } = await client.auth.getSession();
        if (!alive) return;
        setUserId(data.session?.user.id ?? null);
        setEmail(data.session?.user.email ?? null);
        const sub = client.auth.onAuthStateChange((_event, session) => {
          setUserId(session?.user.id ?? null);
          setEmail(session?.user.email ?? null);
        });
        unsubscribe = () => sub.data.subscription.unsubscribe();
      })
      .catch(() => alive && setError("동기화 서버에 연결하지 못했어요."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const run = useCallback(() => {
    const current = engine.current;
    if (!current || !userId) return;
    lastRun.current = Date.now();
    setStatus("syncing");
    current
      .sync(userId)
      .then(() => {
        setStatus("idle");
        setError("");
        setLastSyncedAt(current.lastSyncedAt(userId));
      })
      .catch((reason: unknown) => {
        setStatus("error");
        setError(
          reason instanceof Error && /relation|schema|table/i.test(reason.message)
            ? "서버에 form_sync 표가 아직 없어요. README의 SQL을 먼저 실행해 주세요."
            : "동기화하지 못했어요. 이 기기에는 그대로 저장돼 있고, 연결되면 다시 맞춥니다.",
        );
      });
  }, [userId]);

  // 로그인하면 바로 맞추고, 이 기기에서 바뀌면 잠시 모았다가 올립니다.
  useEffect(() => {
    if (!userId || !engine.current) return;
    setLastSyncedAt(engine.current.lastSyncedAt(userId));
    run();
    let timer: number | undefined;
    const stop = onLocalChange((key) => {
      if (!engine.current?.markDirty(key)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(run, PUSH_DELAY);
    });
    const onFocus = () => {
      if (document.visibilityState === "visible" && Date.now() - lastRun.current > FOCUS_GAP) run();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("online", run);
    return () => {
      stop();
      window.clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("online", run);
    };
  }, [userId, supabase, run]);

  return {
    configured: syncConfigured,
    loading,
    email,
    status,
    error,
    lastSyncedAt,
    async signIn(address, password) {
      if (!supabase) return "동기화 서버에 연결하지 못했어요.";
      const { error: failure } = await supabase.auth.signInWithPassword({
        email: address.trim(),
        password,
      });
      return failure ? authMessage(failure.message) : null;
    },
    async signUp(address, password) {
      if (!supabase) return { error: "동기화 서버에 연결하지 못했어요." };
      if (password.length < 6) return { error: "비밀번호는 6자 이상이어야 해요." };
      const { data, error: failure } = await supabase.auth.signUp({
        email: address.trim(),
        password,
        options: { emailRedirectTo: location.origin + import.meta.env.BASE_URL },
      });
      if (failure) return { error: authMessage(failure.message) };
      if (!data.session)
        return { notice: "확인 메일을 보냈어요. 메일의 링크를 누르면 로그인됩니다." };
      return {};
    },
    async signOut() {
      engine.current?.forget();
      setLastSyncedAt(null);
      setStatus("idle");
      setError("");
      await supabase?.auth.signOut();
    },
    syncNow: run,
  };
}
