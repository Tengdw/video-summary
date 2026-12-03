import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import type { Video } from "../model";
import { PageHeader, Section, Toggle, useStored } from "./shared";
import type { Notify } from "./shared";

interface SystemSettings {
  downloads: number;
  processing: number;
  quality: string;
  audio: string;
  proxy: string;
  retention: string;
  autoClean: boolean;
}
interface CookieMeta {
  name: string;
  updated: string;
}
const defaultSettings: SystemSettings = {
  downloads: 3,
  processing: 2,
  quality: "1080p",
  audio: "mp3",
  proxy: "",
  retention: "30",
  autoClean: true,
};
export interface SettingsProps {
  readonly videos: Video[];
  readonly notify: Notify;
}
export default function Settings({ videos, notify }: SettingsProps) {
  const [settings, saveSettings] = useStored(
    "vk-management-settings-v1",
    defaultSettings,
  );
  const [draft, setDraft] = useState(settings);
  const [cookies, saveCookies] = useStored<Record<string, CookieMeta | null>>(
    "vk-management-cookies-v1",
    { YouTube: null, Bilibili: null },
  );
  const [downloader, saveDownloader] = useStored(
    "vk-management-downloader-v1",
    { version: "2025.04.30", checked: false },
  );
  const [error, setError] = useState("");
  const latest = "2025.05.22";
  const busy = videos.some(
    (video) => video.status === "转录中" || video.status === "总结中",
  );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.proxy.trim()) {
      try {
        const url = new URL(draft.proxy);
        if (
          !["http:", "https:", "socks5:", "socks5h:"].includes(url.protocol) ||
          !url.hostname
        )
          throw new Error();
      } catch {
        setError("请输入有效的 HTTP、HTTPS 或 SOCKS5 代理地址。");
        return;
      }
    }
    setError("");
    notify(
      saveSettings({ ...draft, proxy: draft.proxy.trim() })
        ? "系统设置已保存到当前浏览器"
        : "浏览器存储不可用，系统设置未能保存",
    );
  }
  function upload(platform: string, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".txt") || file.size === 0) {
      notify("请选择非空的 .txt Cookie 文件");
      return;
    }
    const next = {
      ...cookies,
      [platform]: {
        name: file.name,
        updated: new Date().toLocaleString("zh-CN", { hour12: false }),
      },
    };
    notify(
      saveCookies(next)
        ? `${platform} Cookie 文件已模拟上传，仅保存文件名和更新时间`
        : "浏览器存储不可用，Cookie 状态未能保存",
    );
  }
  function checkDownloader() {
    const saved = saveDownloader({ ...downloader, checked: true });
    notify(
      saved
        ? downloader.version === latest
          ? `演示中已是稳定版 ${latest}`
          : `发现演示稳定版 ${latest}，可手动升级`
        : "浏览器存储不可用，未能保存检查结果",
    );
  }
  function upgradeDownloader() {
    if (busy) {
      notify("存在转录中或总结中的任务，请等待任务结束后再升级 yt-dlp");
      return;
    }
    notify(
      saveDownloader({ version: latest, checked: true })
        ? `已模拟升级到 ${latest}`
        : "浏览器存储不可用，升级状态未能保存",
    );
  }
  return (
    <div className="mgmt-settings">
      <PageHeader
        title="系统设置"
        description="设置仅保存在当前浏览器；Cookie 与工具升级为交互演示。"
      />
      <Section title="平台 Cookie">
        <div className="mgmt-settings-body">
          {["YouTube", "Bilibili"].map((platform) => (
            <div className="mgmt-setting-row mgmt-cookie-row" key={platform}>
              <div>
                <div className="mgmt-row-title">
                  {platform}
                  <span
                    className={`badge ${cookies[platform] ? "mgmt-status-success" : "mgmt-status-neutral"}`}
                  >
                    {cookies[platform] ? "已配置（模拟）" : "未配置"}
                  </span>
                </div>
                <p className="muted">
                  上次替换：{cookies[platform]?.updated || "—"}
                </p>
                {cookies[platform] && (
                  <small className="muted">{cookies[platform]?.name}</small>
                )}
              </div>
              <div className="mgmt-actions">
                <label
                  className={`btn mgmt-upload ${cookies[platform] ? "" : "primary"}`}
                >
                  {cookies[platform] ? "替换" : "上传"}
                  <input
                    type="file"
                    accept=".txt,text/plain"
                    aria-label={`${platform} Cookie ${cookies[platform] ? "替换" : "上传"}`}
                    onChange={(event) => upload(platform, event)}
                  />
                </label>
                {cookies[platform] && (
                  <button
                    type="button"
                    className="btn mgmt-danger"
                    onClick={() =>
                      notify(
                        saveCookies({ ...cookies, [platform]: null })
                          ? `${platform} Cookie 模拟记录已删除`
                          : "浏览器存储不可用，未能删除记录",
                      )
                    }
                  >
                    删除
                  </button>
                )}
              </div>
            </div>
          ))}
          <p className="muted mgmt-footnote">
            演示仅记录文件名，不读取或保存 Cookie 内容。
          </p>
        </div>
      </Section>
      <Section title="yt-dlp">
        <div className="mgmt-settings-body">
          <div className="mgmt-setting-row">
            <div className="mgmt-actions">
              <span className="muted">当前生效版本：</span>
              <code>{downloader.version}</code>
              <span className="badge mgmt-status-neutral">模拟</span>
            </div>
            <div className="mgmt-actions">
              <button type="button" className="btn" onClick={checkDownloader}>
                检查稳定版
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={
                  busy || !downloader.checked || downloader.version === latest
                }
                aria-describedby={busy ? "mgmt-upgrade-blocked" : undefined}
                onClick={upgradeDownloader}
              >
                {downloader.version === latest ? "已是演示稳定版" : "手动升级"}
              </button>
            </div>
          </div>
          {busy && (
            <p
              className="mgmt-warning mgmt-footnote"
              id="mgmt-upgrade-blocked"
              role="status"
            >
              存在转录中或总结中的任务。为保持正在执行任务使用的工具版本稳定，请等待任务结束后再手动升级
              yt-dlp。
            </p>
          )}
        </div>
      </Section>
      <form className="mgmt-settings-form" onSubmit={submit}>
        <Section title="并发">
          <div className="mgmt-settings-body mgmt-form-grid">
            <label>
              最大并发下载任务数
              <input
                type="number"
                required
                min={1}
                max={10}
                step={1}
                value={draft.downloads}
                onChange={(event) =>
                  setDraft({ ...draft, downloads: Number(event.target.value) })
                }
              />
            </label>
            <label>
              最大并发处理 / 总结任务数
              <input
                type="number"
                required
                min={1}
                max={10}
                step={1}
                value={draft.processing}
                onChange={(event) =>
                  setDraft({ ...draft, processing: Number(event.target.value) })
                }
              />
            </label>
          </div>
        </Section>
        <Section title="下载配置">
          <div className="mgmt-settings-body mgmt-form-grid">
            <label>
              最高视频画质
              <select
                value={draft.quality}
                onChange={(event) =>
                  setDraft({ ...draft, quality: event.target.value })
                }
              >
                <option value="1080p">1080p</option>
                <option value="720p">720p</option>
                <option value="audio">仅音频</option>
              </select>
            </label>
            <label>
              音频提取格式
              <select
                value={draft.audio}
                onChange={(event) =>
                  setDraft({ ...draft, audio: event.target.value })
                }
              >
                <option value="mp3">MP3</option>
                <option value="m4a">M4A</option>
                <option value="wav">WAV</option>
              </select>
            </label>
            <label className="mgmt-span-all">
              网络代理
              <input
                value={draft.proxy}
                placeholder="http://127.0.0.1:7890"
                onChange={(event) => {
                  setDraft({ ...draft, proxy: event.target.value });
                  setError("");
                }}
                aria-invalid={!!error}
                aria-describedby={error ? "mgmt-proxy-error" : undefined}
              />
            </label>
            {error && (
              <p
                className="mgmt-error mgmt-span-all"
                role="alert"
                id="mgmt-proxy-error"
              >
                {error}
              </p>
            )}
          </div>
        </Section>
        <Section title="文件保留策略">
          <div className="mgmt-settings-body">
            <label className="mgmt-half-width">
              原始视频保留天数
              <select
                value={draft.retention}
                onChange={(event) =>
                  setDraft({ ...draft, retention: event.target.value })
                }
              >
                <option value="7">7 天</option>
                <option value="30">30 天</option>
                <option value="forever">永久保留</option>
              </select>
            </label>
            <div className="mgmt-setting-row">
              <span>自动清理临时转录缓存</span>
              <Toggle
                checked={draft.autoClean}
                label="自动清理临时转录缓存"
                onChange={(autoClean) => setDraft({ ...draft, autoClean })}
              />
            </div>
          </div>
        </Section>
        <div className="mgmt-save-footer">
          <span className="muted">更改后点击保存，下次打开时自动恢复。</span>
          <button className="btn primary" type="submit">
            保存设置
          </button>
        </div>
      </form>
    </div>
  );
}
