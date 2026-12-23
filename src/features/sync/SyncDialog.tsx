import { forwardRef, useState, type FormEvent } from "react";
import { LogOut, RefreshCw, X } from "lucide-react";
import type { CloudSync } from "./useCloudSync";
import "./sync.css";

const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

interface Props {
  sync: CloudSync;
  onClose: () => void;
}

/** 로그인, 마지막 동기화 시각, 지금 동기화·로그아웃 */
const SyncDialog = forwardRef<HTMLDialogElement, Props>(function SyncDialog(
  { sync, onClose },
  ref,
) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "notice"; text: string } | null>(null);
  const signup = mode === "signup";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    if (signup) {
      const result = await sync.signUp(address, password);
      if (result.error) setMessage({ tone: "error", text: result.error });
      else if (result.notice) setMessage({ tone: "notice", text: result.notice });
    } else {
      const failure = await sync.signIn(address, password);
      if (failure) setMessage({ tone: "error", text: failure });
    }
    setPassword("");
    setBusy(false);
  }

  return (
    <dialog
      ref={ref}
      className="sync-dialog"
      aria-labelledby="sync-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="sync-body">
        <button
          className="icon-button sync-close"
          aria-label="닫기"
          onClick={(event) => event.currentTarget.closest("dialog")?.close()}
        >
          <X size={18} />
        </button>
        <h2 id="sync-title">기기 간 동기화</h2>
        {sync.loading ? (
          <p className="sync-lead">불러오는 중…</p>
        ) : sync.email ? (
          <>
            <p className="sync-lead">
              운동 기록, 즐겨찾기, 루틴을 이 계정으로 맞추고 있어요.
            </p>
            <dl className="sync-facts">
              <div>
                <dt>계정</dt>
                <dd>{sync.email}</dd>
              </div>
              <div>
                <dt>마지막 동기화</dt>
                <dd>
                  {sync.status === "syncing"
                    ? "맞추는 중…"
                    : sync.lastSyncedAt
                      ? timeFormat.format(new Date(sync.lastSyncedAt))
                      : "아직 없음"}
                </dd>
              </div>
            </dl>
            {sync.error && (
              <p className="sync-message" data-tone="error" role="alert">
                {sync.error}
              </p>
            )}
            <div className="sync-actions">
              <button
                className="button primary"
                onClick={sync.syncNow}
                disabled={sync.status === "syncing"}
              >
                <RefreshCw size={15} data-spinning={sync.status === "syncing" || undefined} />
                지금 동기화
              </button>
              <button className="button" onClick={() => void sync.signOut()}>
                <LogOut size={15} />
                로그아웃
              </button>
            </div>
            <p className="sync-note">
              로그아웃해도 이 기기의 기록은 남아요.
            </p>
          </>
        ) : (
          <>
            <p className="sync-lead">
              로그인하면 다른 기기에서도 기록을 이어서 볼 수 있어요. 처음 로그인할 때 이
              기기의 기록과 계정의 기록을 합치고, 아무것도 지우지 않아요.
            </p>
            <form className="sync-form" onSubmit={submit}>
              <label>
                이메일
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                />
              </label>
              <label>
                비밀번호
                <input
                  type="password"
                  autoComplete={signup ? "new-password" : "current-password"}
                  minLength={6}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              {message && (
                <p
                  className="sync-message"
                  data-tone={message.tone}
                  role={message.tone === "error" ? "alert" : "status"}
                >
                  {message.text}
                </p>
              )}
              <button className="button primary" disabled={busy}>
                {busy ? "확인 중…" : signup ? "가입하기" : "로그인"}
              </button>
            </form>
            <button
              className="sync-switch"
              onClick={() => {
                setMode(signup ? "login" : "signup");
                setMessage(null);
              }}
            >
              {signup ? "이미 계정이 있어요" : "처음이에요, 가입할게요"}
            </button>
          </>
        )}
      </div>
    </dialog>
  );
});

export default SyncDialog;
