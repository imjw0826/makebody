import type { SupabaseClient } from "@supabase/supabase-js";
import type { SyncRemote } from "./engine";
import type { Snapshot } from "./snapshot";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** 환경변수가 없으면 동기화 메뉴를 숨기고 지금처럼 이 기기에만 저장합니다. */
export const syncConfigured = Boolean(url && key);

let client: Promise<SupabaseClient> | null = null;
/** Supabase 코드는 동기화를 쓸 때만 불러옵니다. */
export function getClient(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url!, key!),
  );
  return client;
}

const TABLE = "form_sync";

export function supabaseRemote(supabase: SupabaseClient): SyncRemote {
  return {
    async pull(userId) {
      const { data, error } = await supabase
        .from(TABLE)
        .select("data, updated_at")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ? { data: data.data, updatedAt: String(data.updated_at) } : null;
    },
    async push(userId, snapshot: Snapshot) {
      const { data, error } = await supabase
        .from(TABLE)
        .upsert({ user_id: userId, data: snapshot, updated_at: new Date().toISOString() })
        .select("updated_at")
        .single();
      if (error) throw new Error(error.message);
      return String(data.updated_at);
    },
  };
}

export function authMessage(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login")) return "이메일 또는 비밀번호가 맞지 않아요.";
  if (text.includes("already registered")) return "이미 가입한 이메일이에요. 로그인해 주세요.";
  if (text.includes("not confirmed")) return "가입 확인 메일의 링크를 누른 뒤 로그인해 주세요.";
  if (text.includes("password")) return "비밀번호는 6자 이상이어야 해요.";
  if (text.includes("email")) return "이메일 주소를 확인해 주세요.";
  if (text.includes("fetch") || text.includes("network")) return "서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.";
  return "지금은 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
}
