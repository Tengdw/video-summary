import { useEffect, useRef, useState } from "react";
import { Search, SquarePlay } from "../Icons";
import { isActive } from "../model";
import type { Options, Provider, Template, Video } from "../model";
import AddVideoDialog from "./AddVideoDialog";
import LibraryDialog from "./LibraryDialog";
import VideoRow from "./VideoRow";
import "./library.css";

export interface LibraryProps {
  readonly videos: Video[];
  readonly providers: Provider[];
  readonly templates: Template[];
  readonly query: string;
  readonly setQuery: (value: string) => void;
  readonly onAdd: (url: string, options: Options, title: string) => void;
  readonly onDelete: (id: string) => void;
  readonly onRegenerate: (id: string) => void;
}

export default function Library({
  videos,
  providers,
  templates,
  query,
  setQuery,
  onAdd,
  onDelete,
  onRegenerate,
}: LibraryProps) {
  const [platform, setPlatform] = useState<"全部" | Video["platform"]>("全部");
  const [adding, setAdding] = useState(() => location.hash === "#/add");
  const [deleting, setDeleting] = useState<Video | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const closeAdd = () => {
    setAdding(false);
    if (location.hash === "#/add") location.hash = "#/videos";
  };
  useEffect(() => {
    const openFromRoute = () => {
      if (location.hash === "#/add") setAdding(true);
    };
    window.addEventListener("hashchange", openFromRoute);
    return () => window.removeEventListener("hashchange", openFromRoute);
  }, []);
  const search = query.trim().toLocaleLowerCase();
  const filtered = videos.filter(
    (video) =>
      (platform === "全部" || video.platform === platform) &&
      (!search ||
        `${video.title}\n${video.author ?? ""}`.toLocaleLowerCase().includes(search)),
  );
  return (
    <section className="library-page">
      <header className="library-heading">
        <h1>视频库</h1>
        <button
          type="button"
          className="btn primary library-add-button"
          onClick={() => setAdding(true)}
        >
          <span className="library-plus" aria-hidden="true" />
          添加视频
        </button>
      </header>
      <div className="library-toolbar">
        <div className="library-search">
          <Search size={20} />
          <input
            ref={searchInput}
            aria-label="搜索视频标题或作者"
            type="search"
            placeholder="搜索视频标题或作者"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="library-segments" role="group" aria-label="平台筛选">
          {(["全部", "YouTube", "Bilibili"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={platform === value}
              className={platform === value ? "is-active" : ""}
              onClick={() => setPlatform(value)}
            >
              {value}
            </button>
          ))}
        </div>
      </div>
      {(search || platform !== "全部") && (
        <div className="library-results muted" role="status">
          找到 {filtered.length} 个视频
        </div>
      )}
      {filtered.length > 0 ? (
        <ul className="library-list">
          {filtered.map((video) => (
            <VideoRow
              key={video.id}
              video={video}
              onDelete={(selected) => {
                setDeleting(selected);
                setDeleteError("");
              }}
              onRegenerate={onRegenerate}
            />
          ))}
        </ul>
      ) : (
        <div className="library-empty">
          <SquarePlay size={36} />
          <h2>{videos.length ? "没有找到匹配的视频" : "视频库暂无视频"}</h2>
          <p className="muted">
            {videos.length
              ? "试试其他标题、作者，或切换平台筛选。"
              : "添加 YouTube 或 Bilibili 链接，开始整理视频中的知识。"}
          </p>
          <button
            type="button"
            className={`btn${videos.length ? "" : " primary"}`}
            onClick={() => {
              if (videos.length) {
                setQuery("");
                setPlatform("全部");
                searchInput.current?.focus();
              } else setAdding(true);
            }}
          >
            {videos.length ? "清除筛选" : "添加第一个视频"}
          </button>
        </div>
      )}
      {adding && (
        <AddVideoDialog
          videos={videos}
          providers={providers}
          templates={templates}
          onAdd={onAdd}
          onClose={closeAdd}
        />
      )}
      {deleting && (
        <LibraryDialog
          title="删除视频？"
          titleId="library-delete-title"
          compact
          onClose={() => setDeleting(null)}
        >
          <div className="library-dialog-body">
            <p>
              确定删除「<strong>{deleting.title}</strong>」？
            </p>
            <p className="muted">
              该视频及其转录和总结版本将从视频库移除，此操作无法撤销。
            </p>
            {isActive(deleting.status) && (
              <p className="library-notice">
                此视频仍在处理中，删除后将不再保留此任务的结果。
              </p>
            )}
            {deleteError && (
              <p role="alert" className="library-error">
                {deleteError}
              </p>
            )}
          </div>
          <footer className="library-dialog-footer">
            <button
              autoFocus
              type="button"
              className="btn"
              onClick={() => setDeleting(null)}
            >
              取消
            </button>
            <button
              type="button"
              className="btn library-danger-button"
              onClick={() => {
                try {
                  onDelete(deleting.id);
                  setDeleting(null);
                } catch {
                  setDeleteError("删除失败，请稍后重试。");
                }
              }}
            >
              确认删除
            </button>
          </footer>
        </LibraryDialog>
      )}
    </section>
  );
}
