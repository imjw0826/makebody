/**
 * 이 기기에서 저장 값이 바뀌었음을 알리는 작은 신호.
 * 동기화 기능이 꺼져 있으면 아무도 듣지 않으므로 비용이 거의 없습니다.
 */
type Listener = (key: string) => void;
const listeners = new Set<Listener>();

export function markLocalChange(key: string) {
  listeners.forEach((listener) => listener(key));
}

export function onLocalChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
