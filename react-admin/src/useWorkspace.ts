import { newRecordId } from "./model";
import { useEffect, useState } from "react";
import { isActive, providersSeed, templatesSeed, videoSeeds } from "./model";
import type { Options, Provider, Template, Video } from "./model";

function useSaved<T>(key: string, initial: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved) as T;
    } catch {
      /* A disabled storage area still supports an in-memory session. */
    }
    return initial();
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Keep the current session usable. */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

function advance(video: Video, now: number): Video {
  if (!video.started || !isActive(video.status)) return video;
  const elapsed = now - video.started;
  const status =
    elapsed >= 9000
      ? "已完成"
      : elapsed >= 5500 || video.hasTranscript
        ? "总结中"
        : elapsed >= 2000
          ? "转录中"
          : video.status;
  if (status === video.status) return video;
  if (status !== "已完成")
    return {
      ...video,
      status,
      changed: now,
      hasTranscript: status === "总结中",
    };
  const version = {
    ...video.options,
    id: Math.max(0, ...video.versions.map((v) => v.id)) + 1,
  };
  return {
    ...video,
    status,
    changed: now,
    started: undefined,
    hasTranscript: true,
    versions: [...video.versions, version],
  };
}

export function useWorkspace() {
  const [videos, setVideos] = useSaved<Video[]>(
    "vk-prototype-v1-videos",
    videoSeeds,
  );
  const [providers, setProviders] = useSaved<Provider[]>(
    "vk-prototype-v1-providers",
    () => providersSeed,
  );
  const [templates, setTemplates] = useSaved<Template[]>(
    "vk-prototype-v1-templates",
    () => templatesSeed,
  );
  const [message, notify] = useState("");
  useEffect(() => {
    const timer = window.setInterval(
      () =>
        setVideos((previous) => {
          const next = previous.map((video) => advance(video, Date.now()));
          return next.some((video, index) => video !== previous[index])
            ? next
            : previous;
        }),
      500,
    );
    return () => window.clearInterval(timer);
  }, [setVideos]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => notify(""), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  function snapshot(options: Options): Options {
    const label = (id: string) => {
      const provider = providers.find((item) => item.id === id);
      return provider ? provider.name + " · " + provider.model : id;
    };
    return {
      ...options,
      asrLabel: label(options.asr),
      modelLabel: label(options.model),
      templateVersion: templates.find((item) => item.name === options.template)
        ?.version,
    };
  }

  function add(url: string, options: Options, title: string) {
    const existing = videos.find((v) => v.url === url);
    if (existing) {
      location.hash = existing.versions.length
        ? "#/videos/" + existing.id
        : "#/jobs/" + existing.id;
      notify("已打开现有记录");
      return;
    }
    const id = newRecordId();
    const platform = /bilibili\.com|b23\.tv/.test(new URL(url).hostname)
      ? "Bilibili"
      : "YouTube";
    const video: Video = {
      id,
      url,
      title: title || platform + " 视频",
      author: "模拟视频",
      platform,
      duration: 1716,
      cover: platform === "Bilibili" ? "/covers/agent.jpg" : "/covers/live.jpg",
      status: "排队中",
      options: snapshot(options),
      versions: [],
      started: Date.now(),
      changed: Date.now(),
    };
    setVideos((previous) => [video, ...previous]);
    location.hash = "#/jobs/" + id;
    notify("已加入模拟处理队列");
  }
  function restart(id: string, options?: Options) {
    const target = videos.find((video) => video.id === id);
    if (!target || isActive(target.status)) return;
    const nextOptions = options ?? target.options;
    if (
      !providers.some(
        (item) =>
          item.kind === "LLM" &&
          item.enabled &&
          item.model.trim() &&
          item.id === nextOptions.model,
      )
    ) {
      notify("请先在模型配置中启用总结模型，或选择其他模型");
      return;
    }
    setVideos((previous) =>
      previous.map((video) => {
        if (video.id !== id || isActive(video.status)) return video;
        return {
          ...video,
          status: video.hasTranscript ? "总结中" : "排队中",
          options: snapshot(nextOptions),
          started: Date.now(),
          changed: Date.now(),
        };
      }),
    );
    notify("已开始模拟处理");
  }
  function cancel(id: string) {
    setVideos((previous) =>
      previous.map((video) =>
        video.id === id && isActive(video.status)
          ? {
              ...video,
              status: "已取消",
              started: undefined,
              changed: Date.now(),
            }
          : video,
      ),
    );
  }
  function remove(id: string) {
    setVideos((previous) => previous.filter((video) => video.id !== id));
    notify("已删除视频");
  }
  return {
    videos,
    providers,
    setProviders,
    templates,
    setTemplates,
    add,
    restart,
    cancel,
    remove,
    message,
    notify,
  };
}
