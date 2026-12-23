import {
  SYNCED_KEYS,
  isEmptySnapshot,
  mergeSnapshots,
  normalizeSnapshot,
  readLocalSnapshot,
  sameSnapshot,
  writeLocalSnapshot,
  type Snapshot,
} from "./snapshot";

/** 서버와 주고받는 최소 기능. Supabase 없이도 시험할 수 있게 따로 둡니다. */
export interface SyncRemote {
  pull(userId: string): Promise<{ data: unknown; updatedAt: string } | null>;
  push(userId: string, data: Snapshot): Promise<string>;
}

interface SyncMeta {
  userId: string;
  /** 마지막으로 맞춘 서버 updated_at */
  remoteAt: string | null;
  /** 마지막으로 맞춘 뒤 이 기기에서 바뀐 것이 있는지 */
  dirty: boolean;
  /** 마지막으로 맞춘 시각(이 기기 기준, 화면 표시용) */
  syncedAt: string | null;
}

export const META_KEY = "form:sync:v1";

function readMeta(storage: Storage): SyncMeta | null {
  try {
    const raw = JSON.parse(storage.getItem(META_KEY) ?? "null");
    return raw && typeof raw.userId === "string" ? (raw as SyncMeta) : null;
  } catch {
    return null;
  }
}

export type SyncOutcome = "pulled" | "pushed" | "merged" | "unchanged";

/**
 * 한 계정의 데이터를 이 기기와 맞춥니다.
 * - 이 계정으로 처음 맞추는 기기: 양쪽을 합칩니다(아무것도 지우지 않음).
 * - 서버만 바뀜: 서버 값을 받습니다. 이 기기만 바뀜: 올립니다.
 * - 양쪽 다 바뀜: 합친 뒤 올립니다.
 */
export function createSyncEngine(remote: SyncRemote, storage: Storage = localStorage) {
  let queue: Promise<unknown> = Promise.resolve();

  const saveMeta = (meta: SyncMeta) =>
    storage.setItem(META_KEY, JSON.stringify(meta));

  async function run(userId: string): Promise<SyncOutcome> {
    const meta = readMeta(storage);
    const known = meta?.userId === userId ? meta : null;
    const local = readLocalSnapshot(storage);
    const server = await remote.pull(userId);
    const serverData = server ? normalizeSnapshot(server.data) : null;
    const done = (remoteAt: string, outcome: SyncOutcome) => {
      saveMeta({ userId, remoteAt, dirty: false, syncedAt: new Date().toISOString() });
      return outcome;
    };
    const upload = async (data: Snapshot, outcome: SyncOutcome) =>
      done(await remote.push(userId, data), outcome);

    if (!serverData || !server) {
      if (isEmptySnapshot(local) && !known) {
        saveMeta({ userId, remoteAt: null, dirty: false, syncedAt: new Date().toISOString() });
        return "unchanged";
      }
      return upload(local, "pushed");
    }
    const serverChanged = !known || known.remoteAt !== server.updatedAt;
    const localChanged = !known || known.dirty;
    if (serverChanged && localChanged) {
      const merged = mergeSnapshots(local, serverData);
      writeLocalSnapshot(merged, storage);
      if (sameSnapshot(merged, serverData)) return done(server.updatedAt, "pulled");
      return upload(merged, "merged");
    }
    if (serverChanged) {
      writeLocalSnapshot(serverData, storage);
      return done(server.updatedAt, "pulled");
    }
    if (localChanged && !sameSnapshot(local, serverData)) return upload(local, "pushed");
    return done(server.updatedAt, "unchanged");
  }

  return {
    /** 동시에 여러 번 불러도 차례로 한 번씩 실행합니다. */
    sync(userId: string): Promise<SyncOutcome> {
      const next = queue.then(() => run(userId));
      queue = next.catch(() => undefined);
      return next;
    },
    /** 이 기기에서 동기화 대상 값이 바뀌었으면 표시해 둡니다. */
    markDirty(key: string) {
      if (!SYNCED_KEYS.includes(key)) return false;
      const meta = readMeta(storage);
      if (meta && !meta.dirty) saveMeta({ ...meta, dirty: true });
      return true;
    },
    lastSyncedAt(userId: string): string | null {
      const meta = readMeta(storage);
      return meta?.userId === userId ? meta.syncedAt : null;
    },
    /** 로그아웃: 이 기기 데이터는 그대로 두고, 다음 로그인 때 다시 합치도록 기록만 지웁니다. */
    forget() {
      storage.removeItem(META_KEY);
    },
  };
}
