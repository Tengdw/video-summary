import { useEffect, useRef, useState } from "react";
import { SquarePlay } from "../Icons";
import { isActive } from "../model";
import type { Video } from "../model";
import { formatDuration, videoHref } from "./libraryLogic";

interface VideoRowProps {
  readonly video: Video;
  readonly onDelete: (video: Video) => void;
  readonly onRegenerate: (id: string) => void;
}

export default function VideoRow({ video, onDelete, onRegenerate }: VideoRowProps) {
  const [open, setOpen] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const actions = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const running = isActive(video.status);
  const duration = formatDuration(video.duration);
  const hasDuration = Number.isFinite(video.duration) && video.duration > 0;
  const href = videoHref(video);
  const hasSummary = video.versions.length > 0 || video.status === "已完成";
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
      <a className="library-video-link" href={href}>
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
              <SquarePlay size={28} />
            </span>
          )}
          {hasDuration && (
            <span className="library-duration" aria-hidden="true">
              {duration}
            </span>
          )}
        </div>
        <div className="library-video-info">
          <h2>{video.title}</h2>
          <p>
            <span>{video.platform}</span>
            <span aria-hidden="true">·</span>
            <span className={hasDuration ? "library-meta-duration" : undefined}>
              {duration}
            </span>
            <span aria-hidden="true">·</span>
            <span>{video.author || "作者待获取"}</span>
          </p>
          {video.versions.length > 0 && running && (
            <small className="muted">新版本生成中，仍可阅读已有总结</small>
          )}
        </div>
      </a>
      <div className="library-row-actions">
        <span
          className={`library-status library-status--${video.status === "已完成" ? "done" : video.status === "失败" ? "failed" : running ? "active" : "cancelled"}`}
        >
          {(video.status === "转录中" || video.status === "总结中") && (
            <span className="library-status-dot" aria-hidden="true" />
          )}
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
            className="library-icon-button library-more-button"
            aria-label={`更多操作：${video.title}`}
            aria-expanded={open}
            aria-controls={open ? `library-actions-${video.id}` : undefined}
            onClick={() => setOpen((current) => !current)}
          >
            <span aria-hidden="true" />
          </button>
          {open && (
            <div
              id={`library-actions-${video.id}`}
              className="library-action-popover"
              role="group"
              aria-label={`${video.title}的操作`}
            >
              <a href={href} onClick={() => setOpen(false)}>
                {hasSummary ? "查看总结" : "查看任务"}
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
