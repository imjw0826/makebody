import { useEffect, useRef, useState } from "react";
import { markLocalChange } from "../features/sync/events";
import type { Dispatch, SetStateAction } from "react";
export function useStoredState<T>(
  key: string,
  initial: T,
  validate: (value: unknown) => value is T,
): [T, Dispatch<SetStateAction<T>>, string] {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? "null");
      return validate(stored) ? stored : initial;
    } catch {
      return initial;
    }
  });
  const current = useRef(value);
  const [error, setError] = useState("");
  const update: Dispatch<SetStateAction<T>> = (action) => {
    const next =
      typeof action === "function"
        ? (action as (prev: T) => T)(current.current)
        : action;
    current.current = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setError("");
      markLocalChange(key);
    } catch {
      setError(
        "브라우저 저장 공간에 접근할 수 없습니다. 현재 기록은 새로고침하면 사라질 수 있어요.",
      );
    }
    setValue(next);
  };
  // 다른 탭이나 기기 간 동기화로 값이 바뀌면 다시 읽습니다.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== key) return;
      try {
        const stored = JSON.parse(localStorage.getItem(key) ?? "null");
        const next = validate(stored) ? stored : initial;
        current.current = next;
        setValue(next);
      } catch {
        // 깨진 값은 무시하고 지금 값을 유지합니다.
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // initial과 validate는 호출마다 새로 만들어져도 의미가 같으므로 key만 봅니다.
  }, [key]);
  return [value, update, error];
}
