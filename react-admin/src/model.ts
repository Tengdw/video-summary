export type Platform = "YouTube" | "Bilibili";
export type Status =
  "已完成" | "排队中" | "转录中" | "总结中" | "失败" | "已取消";
export interface Options {
  asrLabel?: string;
  modelLabel?: string;
  templateVersion?: number;
  strategy: string;
  asr: string;
  model: string;
  template: string;
  detail: string;
  prompt: string;
}
export interface Version {
  id: number;
  template: string;
  detail: string;
  model: string;
  prompt: string;
}
export interface Video {
  id: string;
  title: string;
  author: string;
  platform: Platform;
  url: string;
  duration: number;
  cover: string;
  status: Status;
  versions: Version[];
  options: Options;
  changed?: number;
  started?: number;
  hasTranscript?: boolean;
}
export interface Provider {
  id: string;
  name: string;
  kind: "ASR" | "LLM";
  protocol: string;
  model: string;
  enabled: boolean;
  isDefault: boolean;
}
export interface Template {
  name: string;
  prompt: string;
  version: number;
}
export const providersSeed: Provider[] = [
  {
    id: "whisper",
    name: "OpenAI STT",
    kind: "ASR",
    protocol: "OpenAI STT",
    model: "whisper-1",
    enabled: true,
    isDefault: true,
  },
  {
    id: "qwen",
    name: "Qwen-ASR",
    kind: "ASR",
    protocol: "Qwen-ASR",
    model: "qwen-asr",
    enabled: true,
    isDefault: false,
  },
  {
    id: "gpt",
    name: "OpenAI 总结",
    kind: "LLM",
    protocol: "OpenAI Responses",
    model: "gpt-4.1",
    enabled: true,
    isDefault: true,
  },
  {
    id: "deepseek",
    name: "DeepSeek 总结",
    kind: "LLM",
    protocol: "Chat Completions",
    model: "deepseek-chat",
    enabled: true,
    isDefault: false,
  },
];
export const templatesSeed: Template[] = [
  { name: "通用知识", prompt: "提取核心观点、论据和结论。", version: 1 },
  { name: "技术教程", prompt: "保留原理、操作步骤与注意事项。", version: 1 },
  { name: "直播录播", prompt: "按话题整理讲解和问答。", version: 1 },
];
const defaults: Options = {
  asrLabel: "OpenAI STT · whisper-1",
  modelLabel: "OpenAI 总结 · gpt-4.1",
  templateVersion: 1,
  strategy: "字幕优先",
  asr: "whisper",
  model: "gpt",
  template: "技术教程",
  detail: "标准",
  prompt: "",
};
export function videoSeeds(): Video[] {
  const base = {
    author: "技术分享",
    options: defaults,
    duration: 1716,
    platform: "YouTube" as const,
    changed: Date.now(),
  };
  return [
    {
      ...base,
      id: "mvcc",
      title: "PostgreSQL 事务与 MVCC 原理",
      cover: "/covers/mvcc.jpg",
      url: "https://www.youtube.com/watch?v=demoMVCC001",
      status: "已完成",
      hasTranscript: true,
      versions: [
        { ...defaults, id: 1, detail: "简洁" },
        { ...defaults, id: 2 },
      ],
    },
    {
      ...base,
      id: "agent",
      title: "AI Agent 架构设计与实践",
      author: "架构笔记",
      platform: "Bilibili",
      duration: 2538,
      cover: "/covers/agent.jpg",
      url: "https://www.bilibili.com/video/BV1demoAgent",
      status: "失败",
      hasTranscript: true,
      versions: [],
    },
    {
      ...base,
      id: "live",
      title: "技术分享直播录播",
      author: "开发者频道",
      duration: 3761,
      cover: "/covers/live.jpg",
      url: "https://www.youtube.com/watch?v=demoLIVE001",
      status: "转录中",
      started: Date.now() + 18000,
      versions: [],
      options: { ...defaults, template: "直播录播" },
    },
  ];
}
export const isActive = (status: Status) =>
  ["排队中", "转录中", "总结中"].includes(status);

// getRandomValues is also available on a phone using a local-network HTTP preview.
export function newRecordId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
