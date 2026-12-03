import { useRef, useState, type CSSProperties } from "react";
import type { Video } from "../model";
import { formatTime } from "./content";

interface PlayerProps {
  readonly video: Video;
  readonly position: number;
  readonly playing: boolean;
  readonly onToggle: () => void;
  readonly onSeek: (time: number) => void;
}
export default function Player({
  video,
  position,
  playing,
  onToggle,
  onSeek,
}: PlayerProps) {
  const playerRef = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [fullscreenMessage, setFullscreenMessage] = useState("");
  const cover = video.id === "mvcc" ? "/covers/mvcc-slide.jpg" : video.cover;
  const progress = position / Math.max(1, video.duration);
  let original = video.url;
  try {
    const url = new URL(video.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") original = "";
    else {
      url.searchParams.set(
        "t",
        video.platform === "Bilibili"
          ? String(Math.floor(position))
          : `${Math.floor(position)}s`,
      );
      original = url.toString();
    }
  } catch {
    original = "";
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (playerRef.current?.requestFullscreen)
        await playerRef.current.requestFullscreen();
      else setExpanded((value) => !value);
    } catch {
      setFullscreenMessage("浏览器未允许全屏，可使用放大视图。");
      setExpanded((value) => !value);
    }
  }
  return (
    <section className="reader-player-section" aria-label="视频播放器">
      <div
        ref={playerRef}
        className={`reader-player${expanded ? " reader-player-expanded" : ""}`}
      >
        <div className="reader-player-preview">
          {cover && !imageFailed ? (
            <img
              src={cover}
              alt={`${video.title}的预览图`}
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="reader-player-fallback">视频预览暂不可用</div>
          )}
        </div>
        <div className="reader-controls">
          <button
            type="button"
            onClick={onToggle}
            aria-label={playing ? "暂停" : "播放"}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              {playing ? (
                <path d="M7 5h3v14H7zm7 0h3v14h-3z" />
              ) : (
                <path d="m8 5 11 7-11 7z" />
              )}
            </svg>
          </button>
          <input
            aria-label="播放进度"
            aria-valuetext={`${formatTime(position)} / ${formatTime(video.duration)}`}
            type="range"
            min="0"
            max={Math.max(1, video.duration)}
            step="1"
            value={position}
            style={{ "--reader-progress": `${progress * 100}%` } as CSSProperties}
            onChange={(e) => onSeek(Number(e.target.value))}
          />
          <span className="reader-time">
            {formatTime(position)} / {formatTime(video.duration)}
          </span>
          <button
            type="button"
            onClick={() => setMuted(!muted)}
            aria-pressed={muted}
            aria-label={muted ? "取消静音" : "静音"}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M11 5 6 9H3v6h3l5 4V5Z" />
              {muted ? (
                <path d="m16 9 5 6m0-6-5 6" />
              ) : (
                <>
                  <path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" />
                </>
              )}
            </svg>
          </button>
          <button
            type="button"
            onClick={fullscreen}
            aria-label={expanded ? "退出放大视图" : "全屏"}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />
            </svg>
          </button>
        </div>
      </div>
      <div className="reader-player-caption">
        <span>
          预览用于模拟播放与时间定位
          {fullscreenMessage ? ` · ${fullscreenMessage}` : ""}
        </span>
        {original && (
          <a href={original} target="_blank" rel="noreferrer">
            在原站打开 ↗
          </a>
        )}
      </div>
    </section>
  );
}
