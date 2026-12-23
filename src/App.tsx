import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChartNoAxesColumn,
  Cloud,
  Dumbbell,
  History,
  ListChecks,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { exercises as baseExercises, muscles } from "./data/exercises";
import { extraExercises } from "./data/exercises.extra";
import ExerciseAnimation from "./components/ExerciseAnimation";
import { RoutineBuilder } from "./features/routines";
import { InsightsPanel } from "./features/insights";
import type { LogEntry } from "./features/insights";
import type { EquipmentId, MuscleId } from "./data/exercises";
import FilterPanel from "./components/FilterPanel";
import ExerciseList from "./components/ExerciseList";
import ExerciseDetail from "./components/ExerciseDetail";
import WorkoutHistory from "./components/WorkoutHistory";
import { validRecords } from "./components/WorkoutForm";
import type { WorkoutRecord } from "./components/WorkoutForm";
import { useStoredState } from "./hooks/useStoredState";
import { SyncDialog, useCloudSync } from "./features/sync";
const exercises = [...baseExercises, ...extraExercises];
type View = "library" | "routines" | "insights" | "history";
const sections = [
  ["library", "라이브러리", Dumbbell],
  ["routines", "루틴", ListChecks],
  ["insights", "통계", ChartNoAxesColumn],
  ["history", "운동 기록", History],
] as const;
const validFavorites = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === "string");
export default function App() {
  const [view, setView] = useState<View>("library");
  const [listView, setListView] = useState<"list" | "grid">("grid");
  const [muscle, setMuscle] = useState<MuscleId | "all">("all");
  const [query, setQuery] = useState("");
  const [available, setAvailable] = useState<EquipmentId[]>([]);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);
  const syncDialog = useRef<HTMLDialogElement>(null);
  const cloud = useCloudSync();
  const [dark, setDark] = useStoredState(
    "form:dark:v1",
    window.matchMedia("(prefers-color-scheme: dark)").matches,
    (value): value is boolean => typeof value === "boolean",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (selectedId) dialog.current?.showModal();
  }, [selectedId]);
  const showExercise = (id: string) => {
    setSelectedId(id);
  };
  const [favorites, setFavorites, favoriteError] = useStoredState(
    "form:favorites:v1",
    [],
    validFavorites,
  );
  const [records, setRecords, recordError] = useStoredState<WorkoutRecord[]>(
    "form:records:v1",
    [],
    validRecords,
  );
  const filtered = exercises.filter(
    (exercise) =>
      (muscle === "all" ||
        exercise.primaryMuscles.includes(muscle) ||
        exercise.secondaryMuscles.includes(muscle)) &&
      (!onlyFavorites || favorites.includes(exercise.id)) &&
      (!onlyAvailable ||
        exercise.equipment.every(
          (id) => id === "bodyweight" || available.includes(id),
        )) &&
      `${exercise.name} ${exercise.englishName}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  );
  const selected = exercises.find((e) => e.id === selectedId);
  const toggleFavorite = (id: string) =>
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  const reset = () => {
    setMuscle("all");
    setQuery("");
    setAvailable([]);
    setOnlyAvailable(false);
    setOnlyFavorites(false);
  };
  const insightLogs = useMemo<LogEntry[]>(
    () =>
      records.map((r) => ({
        id: r.id,
        exerciseId: r.exerciseId,
        date: r.date,
        sets: r.sets,
        reps: r.reps,
        weightKg: r.weight,
      })),
    [records],
  );
  const logSet = (entry: {
    exerciseId: string;
    date: string;
    reps: number;
    weightKg: number;
  }) =>
    setRecords((previous) => {
      const same = previous.find(
        (r) =>
          r.exerciseId === entry.exerciseId &&
          r.date === entry.date &&
          r.reps === entry.reps &&
          r.weight === entry.weightKg,
      );
      if (same)
        return previous.map((r) =>
          r === same ? { ...r, sets: r.sets + 1 } : r,
        );
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          exerciseId: entry.exerciseId,
          name:
            exercises.find((e) => e.id === entry.exerciseId)?.name ??
            entry.exerciseId,
          sets: 1,
          reps: entry.reps,
          weight: entry.weightKg,
          date: entry.date,
        },
        ...previous,
      ];
    });
  const deleteRecord = (id: string) =>
    setRecords((previous) => previous.filter((record) => record.id !== id));
  return (
    <>
      <a className="skip-link" href="#main-content">
        본문으로 건너뛰기
      </a>
      <header className="app-header">
        <div className="header-inner">
          <button
            className="brand"
            aria-label="FORM 홈"
            onClick={() => setView("library")}
          >
            <svg aria-hidden="true" viewBox="0 0 32 32" width="30" height="30">
              <path
                fill="currentColor"
                d="M9 4h22l-3 6H6zm-4 9h20l-3 6H2zm-3 9h10l-3 6H0z"
              />
            </svg>
            FORM
          </button>
          <nav aria-label="주 메뉴">
            {sections.map(([id, label, Icon]) => (
              <button
                key={id}
                aria-current={view === id ? "page" : undefined}
                onClick={() => setView(id)}
              >
                <Icon size={17} />
                {label}
                {id === "history" && records.length > 0 && (
                  <span className="nav-count">{records.length}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="header-actions">
            {cloud.configured && (
              <button
                className="icon-button theme-toggle sync-toggle"
                aria-label={
                  cloud.email ? "기기 간 동기화: 로그인됨" : "기기 간 동기화"
                }
                aria-haspopup="dialog"
                data-state={
                  cloud.status === "error" ? "error" : cloud.email ? "on" : "off"
                }
                onClick={() => syncDialog.current?.showModal()}
              >
                <Cloud size={18} />
              </button>
            )}
            <button
              className="icon-button theme-toggle"
              aria-label={dark ? "라이트 모드" : "다크 모드"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>
      <main id="main-content">
        {favoriteError || recordError ? (
          <p className="storage-error" role="alert">
            {favoriteError || recordError}
          </p>
        ) : null}
        {view === "library" ? (
          <>
            <ExerciseList
              filters={
                <FilterPanel
                  muscle={muscle}
                  onMuscle={setMuscle}
                  available={available}
                  onEquipment={(id) => {
                    const next = available.includes(id)
                      ? available.filter((item) => item !== id)
                      : [...available, id];
                    setAvailable(next);
                    // 기구를 고르면 바로 목록에 반영되도록 필터를 함께 켜고, 모두 해제하면 끈다.
                    setOnlyAvailable(next.length > 0);
                  }}
                  onlyAvailable={onlyAvailable}
                  onOnlyAvailable={setOnlyAvailable}
                  reset={reset}
                />
              }
              view={listView}
              onView={setListView}
              items={filtered}
              query={query}
              onQuery={setQuery}
              onSelect={showExercise}
              favorites={favorites}
              onFavorite={toggleFavorite}
              onlyFavorites={onlyFavorites}
              onOnlyFavorites={() => setOnlyFavorites(!onlyFavorites)}
              reset={reset}
            />
            {selected && (
              <dialog
                className="detail-dialog"
                ref={dialog}
                aria-label={selected.name}
                onClose={() => setSelectedId(undefined)}
                onClick={(e) => {
                  if (e.target === e.currentTarget) dialog.current?.close();
                }}
              >
                <button
                  className="icon-button close-detail"
                  aria-label="상세 닫기"
                  onClick={() => dialog.current?.close()}
                >
                  <X size={20} />
                </button>
                <ExerciseDetail
                  exercise={selected}
                  favorite={favorites.includes(selected.id)}
                  onFavorite={() => toggleFavorite(selected.id)}
                  onSave={(record) =>
                    setRecords((previous) => [record, ...previous])
                  }
                  records={records.filter(
                    (record) => record.exerciseId === selected.id,
                  )}
                  onDelete={deleteRecord}
                />
              </dialog>
            )}
          </>
        ) : view === "routines" ? (
          <RoutineBuilder
            exercises={exercises}
            onSelectExercise={(id) => {
              reset();
              setView("library");
              showExercise(id);
            }}
            renderAnimation={(exercise) => (
              <ExerciseAnimation exercise={exercise} playing compact />
            )}
            onLogSet={logSet}
          />
        ) : view === "insights" ? (
          <InsightsPanel
            logs={insightLogs}
            exercises={exercises}
            muscles={muscles}
            onStartLogging={() => setView("library")}
          />
        ) : (
          <WorkoutHistory
            records={records}
            onDelete={deleteRecord}
            onLibrary={() => setView("library")}
          />
        )}
      </main>
      {cloud.configured && (
        <SyncDialog ref={syncDialog} sync={cloud} onClose={() => {}} />
      )}
    </>
  );
}
