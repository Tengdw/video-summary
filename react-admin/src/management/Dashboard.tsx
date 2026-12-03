import type { Provider, Video } from "../model";
import {
  durationText,
  PageHeader,
  Section,
  Stat,
  videoDuration,
} from "./shared";

export interface DashboardProps {
  readonly videos: Video[];
  readonly providers: Provider[];
  readonly storageGB: number;
}
export default function Dashboard({
  videos,
  providers,
  storageGB,
}: DashboardProps) {
  const active = videos.filter((video) =>
    ["排队中", "转录中", "总结中"].includes(video.status),
  );
  const failed = videos.filter((video) => video.status === "失败");
  const attention = [
    ...failed,
    ...active,
    ...videos.filter((video) => video.status === "已取消"),
  ];
  const completed = videos
    .filter((video) => video.status === "已完成")
    .slice(0, 3);
  const missing = (["ASR", "LLM"] as const).filter(
    (kind) =>
      !providers.some(
        (provider) =>
          provider.kind === kind && provider.enabled && provider.isDefault,
      ),
  );
  return (
    <>
      <PageHeader title="仪表盘" description="个人知识库处理概览与近期任务状态">
        <a className="btn primary" href="#/add">
          ＋ 添加视频
        </a>
      </PageHeader>
      <div className="mgmt-stats">
        <Stat
          label="已收录视频"
          value={
            <>
              {videos.length}
              <span> 个</span>
            </>
          }
          note="全部视频记录"
          href="#/videos"
          symbol="▣"
        />
        <Stat
          label="当前任务状态"
          value={
            <>
              <span>{active.length} 个处理中</span>
              <span className="mgmt-error"> / {failed.length} 个失败</span>
            </>
          }
          href="#/jobs"
          symbol="◷"
        />
        <Stat
          label="累计视频时长"
          value={durationText(
            videos.reduce((sum, video) => sum + video.duration, 0),
          )}
          note="查看模型用量明细 →"
          href="#/usage"
          symbol="◴"
        />
        <Stat
          label="本地存储占用"
          value={
            <>
              {storageGB.toFixed(2)}
              <span> GB</span>
            </>
          }
          note="模拟空间 / 100 GB · 查看存储 →"
          href="#/storage"
          symbol="▤"
        />
      </div>
      {missing.length > 0 && (
        <div className="mgmt-notice">
          尚未设置可用的 {missing.join(" / ")} 默认配置。
          <a href="#/providers">前往模型配置 →</a>
        </div>
      )}
      <Section
        title={`待关注任务 · ${attention.length}`}
        actions={<a href="#/jobs">查看全部任务 →</a>}
      >
        {attention.length === 0 ? (
          <div className="mgmt-empty">
            所有任务都已处理完成，去添加一条新视频吧。
          </div>
        ) : (
          attention.slice(0, 4).map((video) => (
            <div className="mgmt-video-row" key={video.id}>
              <div className="mgmt-grow">
                <div className="mgmt-row-title">
                  <a href={`#/jobs/${video.id}`}>{video.title}</a>
                  <span
                    className={`badge mgmt-status ${video.status === "失败" ? "mgmt-status-error" : ""}`}
                  >
                    {video.status}
                  </span>
                </div>
                <p className="muted">
                  {video.status === "失败"
                    ? "任务未完成，打开任务详情查看原因并重试。"
                    : video.status === "排队中"
                      ? "等待前序任务完成后自动开始"
                      : video.status === "已取消"
                        ? "已保留现有进度，可进入任务详情继续处理"
                        : "后台处理中，可随时离开此页面"}
                </p>
              </div>
              <a className="btn" href={`#/jobs/${video.id}`}>
                {video.status === "失败"
                  ? "查看并重试"
                  : video.status === "已取消"
                    ? "继续处理"
                    : "查看进度"}
              </a>
            </div>
          ))
        )}
      </Section>
      <Section
        title="最近完成的视频"
        actions={<a href="#/videos">进入视频库 →</a>}
      >
        {completed.length === 0 ? (
          <div className="mgmt-empty">
            还没有已完成的视频。完成处理后，总结会显示在这里。
          </div>
        ) : (
          completed.map((video) => (
            <div className="mgmt-video-row" key={video.id}>
              <a
                className="mgmt-thumb"
                href={`#/videos/${video.id}`}
                tabIndex={-1}
                aria-hidden="true"
              >
                {video.cover ? (
                  <img src={video.cover} alt="" />
                ) : (
                  <span>▷</span>
                )}
                <small>{videoDuration(video.duration)}</small>
              </a>
              <div className="mgmt-grow">
                <a className="mgmt-row-title" href={`#/videos/${video.id}`}>
                  {video.title}
                </a>
                <p className="muted">
                  {video.platform} · {video.author} ·{" "}
                  {videoDuration(video.duration)}
                </p>
              </div>
              <span className="badge mgmt-status-success">已完成</span>
              <a className="btn" href={`#/videos/${video.id}`}>
                查看总结
              </a>
            </div>
          ))
        )}
      </Section>
      <div className="mgmt-quick-links">
        <a href="#/templates">管理总结模板 →</a>
        <a href="#/providers">管理模型配置 →</a>
        <a href="#/settings">系统设置 →</a>
      </div>
    </>
  );
}
