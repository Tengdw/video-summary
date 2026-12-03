import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "../Icons";
import type { Options, Provider, Template, Video } from "../model";
import { formatTime } from "./content";
import Player from "./Player";
import ReadingBody, { Highlight, InlineText } from "./ReadingBody";
import RegenerateDialog from "./RegenerateDialog";
import { useReader, type ReaderTab } from "./useReader";
import "./reader.css";

interface ReaderProps {
  readonly video: Video;
  readonly providers: Provider[];
  readonly templates: Template[];
  readonly onRegenerate: (id: string, options: Options) => void;
}
const tabs: { id: ReaderTab; label: string }[] = [
  { id: "summary", label: "内容总结" },
  { id: "timeline", label: "时间线" },
  { id: "transcript", label: "原始转录" },
  { id: "glossary", label: "术语" },
];
export default function Reader(props: ReaderProps) {
  return <ReaderPage key={props.video.id} {...props} />;
}
interface ReaderPageProps extends ReaderProps {}
function ReaderPage({
  video,
  providers,
  templates,
  onRegenerate,
}: ReaderPageProps) {
  const reader = useReader(video);
  const [regenerating, setRegenerating] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabId = useId();
  const actionsRef = useRef<HTMLDetailsElement>(null);
  const moreRef = useRef<HTMLElement>(null);
  const activeJob = ["排队中", "转录中", "总结中"].includes(video.status);
  const canRegenerate = reader.hasTranscript && !activeJob;
  const model = providers.find(
    (provider) => provider.id === reader.version?.model,
  );
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const actions = actionsRef.current;
      if (actions?.open && !actions.contains(event.target as Node))
        actions.open = false;
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);
  function closeActions() {
    if (actionsRef.current) actionsRef.current.open = false;
    moreRef.current?.focus();
  }
  return (
    <div className="reader">
      <div className="reader-action-row">
        <a className="reader-back" href="#/videos">
          <span aria-hidden="true">←</span> 返回视频库
        </a>
        <details
          ref={actionsRef}
          className="reader-more"
          onKeyDown={(event) => {
            if (event.key === "Escape" && actionsRef.current?.open) {
              event.preventDefault();
              closeActions();
            }
          }}
          onBlur={(event) => {
            if (
              event.relatedTarget &&
              !event.currentTarget.contains(event.relatedTarget)
            )
              event.currentTarget.open = false;
          }}
        >
          <summary ref={moreRef}>
            <span className="reader-more-icon" aria-hidden="true">
              •••
            </span>
            更多
          </summary>
          <div className="reader-actions">
            <label>
              总结版本
              <select
                aria-label="选择总结版本"
                value={reader.version?.id ?? ""}
                onChange={(e) => reader.setSelectedId(Number(e.target.value))}
                disabled={!video.versions.length}
              >
                {!video.versions.length && <option value="">暂无成功版本</option>}
                {[...video.versions]
                  .sort((a, b) => b.id - a.id)
                  .map((version) => (
                    <option key={version.id} value={version.id}>
                      版本 v{version.id}
                    </option>
                  ))}
              </select>
            </label>
            <button
              type="button"
              className="btn"
              onClick={() => {
                closeActions();
                setRegenerating(true);
              }}
              disabled={!canRegenerate}
              title={
                !reader.hasTranscript
                  ? "转录完成后可重新总结"
                  : activeJob
                    ? "当前任务完成后可重新总结"
                    : "从当前版本重新总结"
              }
            >
              <span aria-hidden="true">↻</span> 重新总结
            </button>
            <button
              type="button"
              className="btn"
              disabled={!reader.version}
              onClick={() => {
                reader.download();
                closeActions();
              }}
            >
              <span aria-hidden="true">↓</span> 导出 Markdown
            </button>
          </div>
        </details>
      </div>
      <header className="reader-header">
        <h1 className="page-title">{video.title}</h1>
        <p>
          {video.platform} · {formatTime(video.duration)} ·{" "}
          {reader.version?.template ?? video.options.template}
        </p>
      </header>
      {video.status !== "已完成" && (
        <div
          className={`reader-job-note${video.status === "失败" ? " reader-job-error" : ""}`}
          role="status"
        >
          <span>
            {video.status === "失败"
              ? "本次处理失败"
              : video.status === "已取消"
                ? "本次处理已取消"
                : `当前任务${video.status}`}
            {reader.version
              ? "，仍可阅读历史成功版本。"
              : reader.hasTranscript
                ? "，已有转录已保留，可重新总结。"
                : "，完成后即可阅读总结。"}
          </span>
          <a href={`#/jobs/${video.id}`}>查看任务 →</a>
        </div>
      )}
      <Player
        video={video}
        position={reader.position}
        playing={reader.playing}
        onToggle={() => reader.setPlaying(!reader.playing)}
        onSeek={reader.seek}
      />
      <div className="reader-tabs" role="tablist" aria-label="阅读视图切换">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            id={`${tabId}-${tab.id}-tab`}
            type="button"
            role="tab"
            aria-selected={reader.tab === tab.id}
            aria-controls={`${tabId}-${tab.id}-panel`}
            tabIndex={reader.tab === tab.id ? 0 : -1}
            className={reader.tab === tab.id ? "reader-tab-active" : ""}
            onClick={() => reader.setTab(tab.id)}
            onKeyDown={(event) => {
              let next = index;
              if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
              else if (event.key === "ArrowLeft")
                next = (index - 1 + tabs.length) % tabs.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = tabs.length - 1;
              else return;
              event.preventDefault();
              reader.setTab(tabs[next].id);
              tabRefs.current[next]?.focus();
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <article
        className="reader-reading panel"
        role="tabpanel"
        tabIndex={0}
        id={`${tabId}-${reader.tab}-panel`}
        aria-labelledby={`${tabId}-${reader.tab}-tab`}
      >
        {reader.tab === "summary" &&
          (reader.version ? (
            <ReadingBody
              body={reader.body}
              duration={video.duration}
              onSeek={reader.seek}
            />
          ) : (
            <div className="reader-empty">
              <h2>尚无成功的总结版本</h2>
              <p>
                {reader.hasTranscript
                  ? "转录已经保留。你可以查阅原文，或选择模型重新总结。"
                  : activeJob
                    ? "当前视频仍在处理中，完成后将在这里展示总结。"
                    : "暂无可用转录，可在任务页继续处理或重试。"}
              </p>
              {canRegenerate && (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setRegenerating(true)}
                >
                  选择模型并重新总结
                </button>
              )}
              {reader.hasTranscript && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => reader.setTab("transcript")}
                >
                  阅读原始转录
                </button>
              )}
            </div>
          ))}
        {reader.tab === "timeline" && (
          <>
            <h2 className="reader-section-title">视频时间线</h2>
            {reader.hasTranscript ? (
              <div className="reader-timeline">
                {[
                  { time: 0, title: "开场与内容介绍", text: "" },
                  ...reader.content.chapters,
                ]
                  .filter((chapter) => chapter.time <= video.duration)
                  .map((chapter) => (
                    <div key={`${chapter.time}-${chapter.title}`}>
                      <button
                        type="button"
                        className="reader-timestamp"
                        onClick={() => reader.seek(chapter.time)}
                      >
                        {formatTime(chapter.time)}
                      </button>
                      <div>
                        <h3>{chapter.title}</h3>
                        {chapter.text && (
                          <p>
                            <InlineText text={chapter.text} />
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="reader-empty-text">转录完成后可查看时间线。</p>
            )}
          </>
        )}
        {reader.tab === "transcript" && (
          <>
            <div className="reader-transcript-toolbar">
              <div className="reader-search">
                <Search size={18} />
                <input
                  type="search"
                  aria-label="查找转录"
                  placeholder="查找转录中的文字…"
                  value={reader.query}
                  onChange={(e) => reader.setQuery(e.target.value)}
                />
                {reader.query && (
                  <button
                    type="button"
                    aria-label="清除查找"
                    onClick={() => reader.setQuery("")}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              <button
                type="button"
                className="btn"
                onClick={reader.copyTranscript}
                disabled={!reader.transcript.length}
              >
                复制全文
              </button>
            </div>
            <div className="reader-transcript-meta">
              <span>
                {reader.query.trim()
                  ? `${reader.filtered.length} 个匹配片段 / `
                  : ""}
                {reader.transcript.length} 个片段
              </span>
              <span>
                {reader.version
                  ? `版本 v${reader.version.id} 绑定转录`
                  : "已保留的转录"}{" "}
                · 原声语言
              </span>
            </div>
            <div className="reader-transcript">
              {reader.filtered.map((passage, index) => (
                <div key={`${passage.time}-${index}`}>
                  {passage.time !== null && passage.time <= video.duration ? (
                    <button
                      type="button"
                      className="reader-timestamp"
                      onClick={() => reader.seek(passage.time!)}
                    >
                      {passage.approximate ? "约 " : ""}
                      {formatTime(passage.time)}
                    </button>
                  ) : (
                    <span className="reader-untimed">无可靠时间戳</span>
                  )}
                  <p>
                    <Highlight text={passage.text} query={reader.query} />
                  </p>
                </div>
              ))}
            </div>
            {!reader.filtered.length && (
              <p className="reader-empty-text">
                {reader.transcript.length
                  ? "没有找到匹配的转录，请尝试其他关键词。"
                  : "转录尚未就绪，可在任务页查看进度。"}
              </p>
            )}
          </>
        )}
        {reader.tab === "glossary" && (
          <>
            <h2 className="reader-section-title">术语与概念</h2>
            {reader.version ? (
              <dl className="reader-glossary">
                {reader.content.glossary.map((item) => (
                  <div key={item.term}>
                    <dt>{item.term}</dt>
                    <dd>{item.definition}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="reader-empty-text">
                总结完成后可查看提取的术语；现有转录仍可独立阅读。
              </p>
            )}
          </>
        )}
      </article>
      <footer className="reader-footer">
        <span>
          {reader.version
            ? `版本 v${reader.version.id} · ${reader.version.detail} · ${model?.model ?? reader.version.model}`
            : "暂无成功总结"}
        </span>
        <span>演示内容 · 请以原视频为准</span>
      </footer>
      <div className="reader-toast" role="status" aria-live="polite">
        {reader.message}
      </div>
      {regenerating && (
        <RegenerateDialog
          video={video}
          version={reader.version}
          providers={providers}
          templates={templates}
          onClose={() => setRegenerating(false)}
          onSubmit={(options) => {
            onRegenerate(video.id, options);
            setRegenerating(false);
            reader.setMessage("已提交重新总结，可在任务页查看进度。");
          }}
        />
      )}
    </div>
  );
}
