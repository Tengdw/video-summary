import type { Options, Provider, Template, Video } from "../model";

export type ParsedVideoUrl =
  | {
      ok: true;
      url: string;
      platform: Video["platform"];
      mediaId: string;
      part?: number;
      short: boolean;
    }
  | { ok: false; error: string };

/** Strip tracking, playlist and playback offsets while retaining the selected part. */
export function normalizeVideoUrl(input: string): ParsedVideoUrl {
  const value = input.trim();
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return { ok: false, error: "请输入有效的 YouTube 或 Bilibili 视频链接。" };
  }
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    parsed.port
  ) {
    return { ok: false, error: "请使用不含账号或端口的公开视频链接。" };
  }
  const host = parsed.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
  const path = parsed.pathname;
  if (
    host === "youtu.be" ||
    host === "youtube.com" ||
    host === "music.youtube.com"
  ) {
    const id =
      host === "youtu.be"
        ? path.match(/^\/([\w-]+)\/?$/)?.[1]
        : path === "/watch"
          ? parsed.searchParams.get("v")
          : path.match(/^\/(?:shorts|live|embed)\/([\w-]+)\/?$/)?.[1];
    if (!id || !/^[\w-]{11}$/.test(id)) {
      return {
        ok: false,
        error: "请提供单个 YouTube 视频链接；纯播放列表或频道链接暂不支持。",
      };
    }
    return {
      ok: true,
      url: `https://www.youtube.com/watch?v=${id}`,
      platform: "YouTube",
      mediaId: id,
      short: false,
    };
  }
  if (host === "b23.tv") {
    const token = path.match(/^\/([a-zA-Z0-9]+)\/?$/)?.[1];
    if (!token)
      return { ok: false, error: "Bilibili 短链接无效，请粘贴完整视频链接。" };
    // A redirect resolver is required before a short link has a stable video identity.
    return {
      ok: true,
      url: `https://b23.tv/${token}`,
      platform: "Bilibili",
      mediaId: token,
      short: true,
    };
  }
  if (host === "bilibili.com") {
    const id = path.match(/^\/video\/(BV[a-zA-Z0-9]{10}|av\d+)\/?$/i)?.[1];
    if (!id)
      return {
        ok: false,
        error:
          "请提供 /video/BV… 或 /video/av… 单集链接，暂不支持纯合集与直播间链接。",
      };
    const rawPart = parsed.searchParams.get("p");
    if (
      rawPart !== null &&
      (!/^[1-9]\d*$/.test(rawPart) || !Number.isSafeInteger(Number(rawPart)))
    ) {
      return { ok: false, error: "分 P 编号必须为正整数。" };
    }
    const mediaId = /^av/i.test(id) ? id.toLowerCase() : `BV${id.slice(2)}`;
    const part = rawPart === null ? undefined : Number(rawPart);
    return {
      ok: true,
      url: `https://www.bilibili.com/video/${mediaId}${part ? `?p=${part}` : ""}`,
      platform: "Bilibili",
      mediaId,
      part,
      short: false,
    };
  }
  return {
    ok: false,
    error: "目前支持 YouTube 与 Bilibili，请检查链接的域名。",
  };
}

export function isUsableProvider(provider: Provider): boolean {
  return (
    provider.enabled &&
    Boolean(
      provider.id.trim() &&
      provider.name.trim() &&
      provider.protocol.trim() &&
      provider.model.trim(),
    )
  );
}

export function defaultOptions(
  providers: Provider[],
  templates: Template[],
): Options {
  const pick = (kind: Provider["kind"]) => {
    const available = providers.filter(
      (provider) => provider.kind === kind && isUsableProvider(provider),
    );
    return (
      (available.find((provider) => provider.isDefault) ?? available[0])?.id ??
      ""
    );
  };
  return {
    strategy: "字幕优先",
    asr: pick("ASR"),
    model: pick("LLM"),
    template: templates[0]?.name ?? "",
    detail: "标准",
    prompt: "",
  };
}

export function optionErrors(
  options: Options,
  providers: Provider[],
  templates: Template[],
): string[] {
  const errors: string[] = [];
  for (const [kind, id, label] of [
    ["ASR", options.asr, "ASR 配置"],
    ["LLM", options.model, "总结模型配置"],
  ] as const) {
    const provider = providers.find(
      (item) => item.id === id && item.kind === kind,
    );
    if (!provider) errors.push(`请选择${label}。`);
    else if (!provider.enabled)
      errors.push(`${label}「${provider.name}」已停用，请重新选择。`);
    else if (!isUsableProvider(provider))
      errors.push(
        `${label}「${provider.name}」缺少名称、协议或模型，请先完善配置。`,
      );
  }
  if (!templates.some((template) => template.name === options.template))
    errors.push("请选择可用的总结模板。");
  if (options.detail === "自定义" && !options.prompt.trim())
    errors.push("自定义详略需要填写本次补充要求。");
  return errors;
}

export function videoHref(video: Video): string {
  return video.versions.length || video.status === "已完成"
    ? `#/videos/${encodeURIComponent(video.id)}`
    : `#/jobs/${encodeURIComponent(video.id)}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "时长待获取";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  return total >= 3600
    ? `${Math.floor(total / 3600)}:${String(minutes % 60).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
    : `${minutes}:${String(total % 60).padStart(2, "0")}`;
}
