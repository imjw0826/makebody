import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Search,
  Star,
  ArrowUpRight,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { muscles } from "../data/exercises";
import { exerciseMedia, exerciseMediaUrl } from "./ExerciseAnimation";
import type { Exercise } from "../data/exercises";
interface Props {
  view: "list" | "grid";
  onView: (view: "list" | "grid") => void;
  items: Exercise[];
  query: string;
  onQuery: (value: string) => void;
  filters: ReactNode;
  onSelect: (id: string) => void;
  favorites: string[];
  onFavorite: (id: string) => void;
  onlyFavorites: boolean;
  onOnlyFavorites: () => void;
  reset: () => void;
}
export default function ExerciseList(p: Props) {
  const start = useRef<HTMLElement>(null);
  const changePage = (next: number) => {
    setPage(next);
    start.current?.scrollIntoView({ block: "start" });
  };
  const [page, setPage] = useState(0);
  const filterKey = p.items.map((item) => item.id).join(",");
  const pageCount = Math.max(1, Math.ceil(p.items.length / 12));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleItems =
    p.view === "grid"
      ? p.items.slice(currentPage * 12, (currentPage + 1) * 12)
      : p.items;
  useEffect(() => {
    setPage(0);
  }, [filterKey]);
  return (
    <section
      ref={start}
      className={`exercise-list panel ${p.view === "grid" ? "exercise-list--grid" : ""}`}
      aria-label="운동 목록"
    >
      <div className="list-tools">
        <h1>
          운동 라이브러리 <span aria-live="polite">{p.items.length}개</span>
        </h1>
        <label className="search-box">
          <Search size={19} />
          <input
            type="search"
            aria-label="운동 이름 검색"
            placeholder="운동 이름 검색"
            value={p.query}
            onChange={(e) => p.onQuery(e.target.value)}
          />
        </label>
        <button
          className={`favorite-filter ${p.onlyFavorites ? "active" : ""}`}
          aria-label="즐겨찾기"
          aria-pressed={p.onlyFavorites}
          onClick={p.onOnlyFavorites}
        >
          <Star size={17} />
          <span>즐겨찾기</span>
        </button>
        <div
          className="view-switch"
          role="group"
          aria-label="운동 목록 보기 방식"
        >
          <button
            aria-label="격자 보기"
            aria-pressed={p.view === "grid"}
            onClick={() => p.onView("grid")}
          >
            <LayoutGrid size={17} />
          </button>
          <button
            aria-label="목록 보기"
            aria-pressed={p.view === "list"}
            onClick={() => p.onView("list")}
          >
            <List size={17} />
          </button>
        </div>
      </div>
      {p.filters}
      <div className="exercise-rows">
        {p.items.length ? (
          visibleItems.map((item) => (
            <div key={item.id} className="exercise-row">
              <button
                className="row-select"
                onClick={() => p.onSelect(item.id)}
                aria-haspopup="dialog"
              >
                <span className="exercise-symbol">
                  <span className="target-label">
                    {item.primaryMuscles
                      .map((id) => muscles.find((m) => m.id === id)?.name)
                      .join(" · ")}
                  </span>
                  <img
                    src={exerciseMediaUrl(
                      item.id,
                      exerciseMedia(item.id).poster,
                    )}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width="720"
                    height="720"
                  />
                </span>
                <span className="row-copy">
                  <strong>{item.name}</strong>
                  <span>{item.englishName}</span>
                </span>
                <ArrowUpRight className="row-arrow" size={16} />
              </button>
              <button
                className={`star-button ${p.favorites.includes(item.id) ? "is-favorite" : ""}`}
                aria-label={`${item.name} 즐겨찾기`}
                aria-pressed={p.favorites.includes(item.id)}
                onClick={() => p.onFavorite(item.id)}
              >
                <Star size={19} />
              </button>
            </div>
          ))
        ) : (
          <div className="empty-state">
            <Search size={28} />
            <h3>조건에 맞는 운동이 없어요</h3>
            <p>이름이나 기구 조건을 바꿔보세요.</p>
            <button className="button" onClick={p.reset}>
              필터 초기화
            </button>
          </div>
        )}
      </div>
      {p.view === "grid" && p.items.length > 0 && (
        <nav className="grid-pagination" aria-label="운동 목록 페이지">
          <button
            className="button"
            aria-label="이전 운동 페이지"
            disabled={currentPage === 0}
            onClick={() => changePage(currentPage - 1)}
          >
            <ChevronLeft size={15} />
            이전
          </button>
          <span aria-live="polite">
            {currentPage + 1} / {pageCount}
          </span>
          <button
            className="button"
            aria-label="다음 운동 페이지"
            disabled={currentPage + 1 >= pageCount}
            onClick={() => changePage(currentPage + 1)}
          >
            다음
            <ChevronRight size={15} />
          </button>
        </nav>
      )}
    </section>
  );
}
