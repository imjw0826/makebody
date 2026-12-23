/** 기기 사이에 주고받는 데이터: 운동 기록, 즐겨찾기, 루틴 */
export const SYNC_KEYS = {
  records: "form:records:v1",
  favorites: "form:favorites:v1",
  routines: "form.routines.v1",
} as const;
export const SYNCED_KEYS: readonly string[] = Object.values(SYNC_KEYS);

type Item = { id: string } & Record<string, unknown>;
export interface Snapshot {
  version: 1;
  records: Item[];
  favorites: string[];
  routines: Item[];
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const withIds = (value: unknown): Item[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is Item =>
          isObject(item) && typeof item.id === "string" && item.id !== "",
      )
    : [];

/** 어떤 값이 와도 안전한 Snapshot을 돌려줍니다. */
export function normalizeSnapshot(raw: unknown): Snapshot {
  const data = isObject(raw) ? raw : {};
  const routines = Array.isArray(data.routines)
    ? data.routines
    : isObject(data.routines) && Array.isArray(data.routines.routines)
      ? data.routines.routines
      : [];
  return {
    version: 1,
    records: withIds(data.records),
    favorites: Array.isArray(data.favorites)
      ? [
          ...new Set(
            data.favorites.filter(
              (id): id is string => typeof id === "string",
            ),
          ),
        ]
      : [],
    routines: withIds(routines),
  };
}

export const isEmptySnapshot = (s: Snapshot) =>
  s.records.length === 0 && s.favorites.length === 0 && s.routines.length === 0;

export const sameSnapshot = (a: Snapshot, b: Snapshot) =>
  JSON.stringify(normalizeSnapshot(a)) === JSON.stringify(normalizeSnapshot(b));

function unionById(first: Item[], second: Item[]): Item[] {
  const seen = new Set(first.map((item) => item.id));
  return [...first, ...second.filter((item) => !seen.has(item.id))];
}

/**
 * 두 기기의 데이터를 합칩니다. 같은 id가 양쪽에 있으면 first를 남깁니다.
 * 지운 항목도 다른 쪽에 남아 있으면 다시 살아나므로, 양쪽에서 동시에 바뀐 경우에만 씁니다.
 */
export function mergeSnapshots(first: Snapshot, second: Snapshot): Snapshot {
  return {
    version: 1,
    records: unionById(first.records, second.records),
    favorites: [...new Set([...first.favorites, ...second.favorites])],
    routines: unionById(first.routines, second.routines),
  };
}

function readJson(storage: Storage, key: string): unknown {
  try {
    const text = storage.getItem(key);
    return text == null ? null : JSON.parse(text);
  } catch {
    return null;
  }
}

export function readLocalSnapshot(storage: Storage = localStorage): Snapshot {
  return normalizeSnapshot({
    records: readJson(storage, SYNC_KEYS.records),
    favorites: readJson(storage, SYNC_KEYS.favorites),
    routines: readJson(storage, SYNC_KEYS.routines),
  });
}

/** 받은 데이터를 이 기기에 쓰고, 화면이 다시 읽도록 storage 이벤트를 보냅니다. */
export function writeLocalSnapshot(
  snapshot: Snapshot,
  storage: Storage = localStorage,
) {
  const values: [string, unknown][] = [
    [SYNC_KEYS.records, snapshot.records],
    [SYNC_KEYS.favorites, snapshot.favorites],
    [SYNC_KEYS.routines, { version: 1, routines: snapshot.routines }],
  ];
  for (const [key, value] of values) {
    const text = JSON.stringify(value);
    if (storage.getItem(key) === text) continue;
    storage.setItem(key, text);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new StorageEvent("storage", { key, newValue: text, storageArea: storage }),
      );
    }
  }
}
