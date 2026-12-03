import { useEffect, useRef, useState } from "react";
import type { Options, Provider, Template, Video } from "../model";
import AddVideoDialog from "./AddVideoDialog";
import LibraryDialog from "./LibraryDialog";
import { formatDuration, videoHref } from "./libraryLogic";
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

interface VideoRowProps {
  readonly video: Video;
  readonly onDelete: (video: Video) => void;
  readonly onRegenerate: (id: string) => void;
}

function VideoRow({ video, onDelete, onRegenerate }: VideoRowProps) {
  const [open, setOpen] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const actions = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const running = ["排队中", "转录中", "总结中"].includes(video.status);
  useEffect(() => {
    setCoverFailed(false);
  }, [video.cover]);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !actions.current?.contains(event.target)
      )
        setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [open]);
  return (
    <li className="library-row">
      <a className="library-video-link" href={videoHref(video)}>
        <div className="library-cover">
          {video.cover && !coverFailed ? (
            <img
              src={video.cover}
              alt=""
              loading="lazy"
              onError={() => setCoverFailed(true)}
            />
          ) : (
            <span className="library-cover-placeholder" aria-hidden="true">
              ▷
            </span>
          )}
          <span className="library-duration">
            {formatDuration(video.duration)}
          </span>
        </div>
        <div className="library-video-info">
          <h2>{video.title}</h2>
          <p>
            <span>{video.platform}</span>
            <span aria-hidden="true">·</span>
            <span>{video.author || "作者待获取"}</span>
            <span className="library-meta-duration" aria-hidden="true">
              · {formatDuration(video.duration)}
            </span>
          </p>
          {video.versions.length > 0 && running && (
            <small className="muted">新版本生成中，仍可阅读已有总结</small>
          )}
        </div>
      </a>
      <div className="library-row-actions">
        <span
          className={`badge library-status library-status--${video.status === "已完成" ? "done" : video.status === "失败" ? "failed" : running ? "active" : "cancelled"}`}
        >
          <span aria-hidden="true" />
          {video.status}
        </span>
        <div
          ref={actions}
          className="library-more"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setOpen(false);
          }}
        >
          <button
            ref={trigger}
            type="button"
            className="library-icon-button"
            aria-label={`更多操作：${video.title}`}
            aria-expanded={open}
            aria-controls={`library-actions-${video.id}`}
            onClick={() => setOpen((current) => !current)}
          >
            ···
          </button>
          {open && (
            <div
              id={`library-actions-${video.id}`}
              className="library-action-popover"
              aria-label={`${video.title}的操作`}
            >
              <a href={videoHref(video)} onClick={() => setOpen(false)}>
                {video.versions.length || video.status === "已完成"
                  ? "查看总结"
                  : "查看任务"}
              </a>
              {video.versions.length > 0 && (
                <a
                  href={`#/jobs/${encodeURIComponent(video.id)}`}
                  onClick={() => setOpen(false)}
                >
                  查看任务进度
                </a>
              )}
              {/^https?:\/\//i.test(video.url) && (
                <a
                  href={video.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setOpen(false)}
                >
                  在原站打开 ↗
                </a>
              )}
              {!running && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    trigger.current?.focus();
                    onRegenerate(video.id);
                  }}
                >
                  {video.status === "已取消"
                    ? "继续处理"
                    : video.status === "失败"
                      ? "重试处理"
                      : "重新总结"}
                </button>
              )}
              <button
                type="button"
                className="library-delete-action"
                onClick={() => {
                  setOpen(false);
                  trigger.current?.focus();
                  onDelete(video);
                }}
              >
                删除视频
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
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
        `${video.title}\n${video.author}`.toLocaleLowerCase().includes(search)),
  );
  return (
    <section className="library-page">
      <header className="library-heading">
        <div className="library-title">
          <h1 className="page-title">视频库</h1>
        </div>
        <button
          type="button"
          className="btn primary library-add-button"
          onClick={() => setAdding(true)}
        >
          <span aria-hidden="true">＋</span>添加视频
        </button>
      </header>
      <div className="library-toolbar">
        <div className="library-search">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            aria-label="按标题或作者搜索视频"
            type="search"
            placeholder="标题 / 作者搜索"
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
        <ul className="panel library-list">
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
        <div className="panel library-empty">
          <span aria-hidden="true">▷</span>
          <h2>
            {videos.length
              ? "没有找到匹配的视频"
              : "把值得回看的视频，留在这里"}
          </h2>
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
            {["排队中", "转录中", "总结中"].includes(deleting.status) && (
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
