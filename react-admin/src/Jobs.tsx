import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock3,
} from "./Icons";
import { useState } from "react";
import { isActive } from "./model";
import type { Provider, Video } from "./model";

interface JobsProps {
  readonly videos: Video[];
  readonly selected?: string;
  readonly providers: Provider[];
  readonly onCancel: (id: string) => void;
  readonly onRestart: (id: string, model?: string) => void;
}
const labels = ["获取视频信息", "获取原声字幕或语音转录", "生成内容总结"];
const formatTime = (time?: number) =>
  time
    ? new Date(time).toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

function TaskPanel({
  video,
  providers,
  onCancel,
  onRestart,
}: Omit<JobsProps, "videos" | "selected"> & { video: Video }) {
  const models = providers.filter(
    (p) => p.kind === "LLM" && p.enabled && p.model.trim(),
  );
  const [model, setModel] = useState(
    () =>
      models.find((p) => [p.name, p.id].includes(video.options.model))?.id ??
      models[0]?.id ??
      "",
  );
  const active = isActive(video.status);
  const complete =
    video.status === "已完成"
      ? 3
      : video.hasTranscript
        ? 2
        : video.status === "转录中"
          ? 1
          : 0;
  return (
    <div className="task-detail">
      {video.status === "失败" && (
        <div className="task-error">
          <AlertCircle size={19} />
          <div>
            <strong>总结失败</strong>
            <p>模拟模型响应超时。转录已保存，可以切换模型后重试。</p>
          </div>
        </div>
      )}
      <div className="stage-list">
        <strong>分阶段记录</strong>
        {labels.map((label, index) => {
          const done = index < complete,
            current = index === complete;
          const status = done
            ? "已完成"
            : current && active
              ? "进行中"
              : current && video.status === "失败"
                ? "失败"
                : "等待";
          const Icon = done
            ? CheckCircle2
            : status === "失败"
              ? AlertCircle
              : status === "进行中"
                ? Clock3
                : Circle;
          return (
            <div key={label}>
              <Icon
                size={16}
                className={done ? "ok" : status === "失败" ? "danger" : ""}
              />
              <span>
                {index + 1}. {label}
              </span>
              <small>{status}</small>
            </div>
          );
        })}
      </div>
      <details className="task-log">
        <summary>执行日志（已脱敏）</summary>
        <pre>
          {[
            "任务 " + video.id,
            "配置 " + video.options.asr + " / " + video.options.model,
            "转录策略 " + video.options.strategy,
            "当前状态 " + video.status,
          ].join("\n")}
        </pre>
      </details>
      <div className="task-actions">
        {(video.hasTranscript || video.versions.length > 0) && (
          <a
            className="btn"
            href={
              "#/videos/" +
              video.id +
              (video.versions.length ? "" : "?tab=transcript")
            }
          >
            {video.versions.length ? "阅读总结" : "阅读转录"}
          </a>
        )}
        {active ? (
          <button className="btn" onClick={() => onCancel(video.id)}>
            取消任务
          </button>
        ) : (
          video.status !== "已完成" && (
            <>
              <select
                aria-label="重试使用的总结模型"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                {models.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                className="btn primary"
                disabled={!models.some((p) => p.id === model)}
                onClick={() => onRestart(video.id, model)}
              >
                {video.status === "已取消" ? "继续处理" : "重新总结"}
              </button>
            </>
          )
        )}
      </div>
    </div>
  );
}
function configName(providers: Provider[], id: string) {
  return providers.find((p) => p.id === id)?.name ?? id;
}
export default function Jobs({ videos, selected, ...actions }: JobsProps) {
  return (
    <section className="jobs-view">
      <h1 className="page-title">任务管理</h1>
      <div className="panel jobs-table">
        <div className="job-grid table-heading">
          <span>视频名称</span>
          <span>状态</span>
          <span>实际模型配置</span>
          <span>更新时间</span>
        </div>
        {!videos.length && (
          <p className="job-empty">
            暂无处理任务。<a href="#/videos">前往视频库</a>
          </p>
        )}
        {videos.map((v) => (
          <div key={v.id}>
            <a
              className="job-grid job-row"
              href={selected === v.id ? "#/jobs?view=list" : "#/jobs/" + v.id}
              aria-expanded={selected === v.id}
            >
              <strong>
                {selected === v.id ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronRight size={16} />
                )}{" "}
                {v.title}
              </strong>
              <span className={"task-status status-" + v.status}>
                ● {v.status}
              </span>
              <span className="model-cell">
                {v.options.asrLabel ??
                  configName(actions.providers, v.options.asr)}{" "}
                /{" "}
                {v.options.modelLabel ??
                  configName(actions.providers, v.options.model)}
              </span>
              <time>{formatTime(v.changed)}</time>
            </a>
            {selected === v.id && (
              <TaskPanel key={v.id} video={v} {...actions} />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
