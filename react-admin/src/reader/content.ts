import type { Version } from "../model";

export interface Passage {
  time: number | null;
  text: string;
  approximate?: boolean;
}
export interface Chapter {
  time: number;
  title: string;
  text: string;
}
export interface ReadingContent {
  overview: string;
  chapters: Chapter[];
  transcript: Passage[];
  glossary: { term: string; definition: string }[];
}

const mvcc: ReadingContent = {
  overview:
    "本视频系统讲解了 PostgreSQL 如何通过多版本并发控制（MVCC）实现高并发下的读写不阻塞。课程从行版本（Tuple）的底层存储结构切入，深入剖析了事务快照（Snapshot）的可见性判断规则，并结合生产实践阐明了 VACUUM 机制如何清理过期元组及预防事务 ID 回卷。",
  chapters: [
    {
      time: 135,
      title: "MVCC 基本原理",
      text: "解释行版本（Tuple）中的 `xmin`、`xmax` 系统字段，以及更新（UPDATE）操作在底层实际上是插入新版本并将旧版本标记为过期，而非原地覆盖。",
    },
    {
      time: 532,
      title: "事务快照与可见性",
      text: "说明事务启动时获取的快照（Snapshot）结构（包含 `xmin`、`xmax` 与活跃事务列表 `xip_list`），以及引擎如何据此判断某个元组对当前事务是否可见。",
    },
    {
      time: 1170,
      title: "VACUUM 垃圾回收",
      text: "阐述死元组（Dead Tuple）的产生原因、常规 `VACUUM` 与 `VACUUM FULL` 在锁粒度与空间回收上的区别，以及 Autovacuum 的触发阈值与防事务 ID 回卷机制。",
    },
  ],
  transcript: [
    {
      time: 0,
      text: "今天我们从数据库并发控制讲起。多个事务同时读取和修改一行数据时，PostgreSQL 如何让读写尽可能互不阻塞？这里的关键就是 MVCC，多版本并发控制。",
    },
    {
      time: 135,
      text: "每一个行版本都有 xmin 和 xmax。xmin 记录创建这个版本的事务，xmax 可以记录删除或更新它的事务。一次 UPDATE 通常会写入一个新版本，而不是简单地覆盖旧版本。",
    },
    {
      time: 532,
      text: "当一个事务读取数据时，系统会取得快照 Snapshot。快照记录事务边界和当时正在运行的事务列表 xip_list。不同隔离级别下，获取新快照的时机也不一样。",
    },
    {
      time: 564,
      text: "在读取数据页中的某一行时，引擎会结合该行的 xmin、xmax 与当前事务的快照进行比对，从而决定该版本是否对当前查询可见。",
    },
    {
      time: 1170,
      text: "旧版本不再被任何快照需要以后，就可以由 VACUUM 回收。常规 VACUUM 允许日常读写继续进行，VACUUM FULL 会重写表，需要更强的锁。",
    },
    {
      time: 1455,
      text: "需要关注长事务，它会阻止仍可能被读取的旧版本被清理。Autovacuum 除了回收空间，还承担冻结事务 ID、防止回卷的重要工作。",
    },
  ],
  glossary: [
    {
      term: "MVCC · Multi-Version Concurrency Control",
      definition:
        "多版本并发控制。保存同一行的多个版本，让不同事务按各自快照读取可见的数据。",
    },
    {
      term: "Tuple · 行版本",
      definition:
        "PostgreSQL 数据页中的记录版本，包含 xmin、xmax 等用于可见性判断的信息。",
    },
    {
      term: "Snapshot · 事务快照",
      definition:
        "描述事务可见范围和活跃事务的状态，用于判断某个行版本是否可见。",
    },
    {
      term: "VACUUM",
      definition:
        "回收不再需要的行版本，并维护可见性信息；普通 VACUUM 通常使空间可在表内复用。",
    },
  ],
};
const agent: ReadingContent = {
  overview:
    "本视频从单次模型调用出发，介绍 AI Agent 的工具调用、状态管理与任务规划，结合工程实践讨论如何让执行过程可观察、可恢复。",
  chapters: [
    {
      time: 120,
      title: "从模型调用到 Agent 循环",
      text: "将任务拆为观察、规划、行动与反馈。模型负责选择下一步，工具负责与外部系统交互。",
    },
    {
      time: 620,
      title: "工具与状态管理",
      text: "为工具定义清晰的输入输出，在执行之间保存状态，并保留请求标识以避免重复执行。",
    },
    {
      time: 1530,
      title: "评估与生产实践",
      text: "记录关键执行路径，使用具体任务评估结果，并为高影响操作设置人工确认环节。",
    },
  ],
  transcript: [
    {
      time: 0,
      text: "这次分享讨论 AI Agent 的架构设计。首先要定义任务的边界，再决定哪些步骤需要模型推理，哪些步骤可以用确定性的代码完成。",
    },
    {
      time: 120,
      text: "Agent 循环通常包括观察、规划、行动和反馈。工具返回的信息会进入下一轮上下文，让模型判断任务是否已经完成。",
    },
    {
      time: 620,
      text: "工具应该有清晰的参数定义和返回结果。执行状态需要持久化，否则一次进程重启就可能丢失任务进度。",
    },
    {
      time: null,
      text: "这段演示的字幕没有可靠时间戳，但原文依然保留。我们需要把重试和幂等性作为工具接口的一部分。",
    },
    {
      time: 1530,
      text: "上线前要用真实任务做评估。重点观察任务成功率、工具调用次数、延迟和成本。",
    },
  ],
  glossary: [
    {
      term: "Agent 循环",
      definition: "模型观察上下文、选择行动并根据工具反馈继续执行的过程。",
    },
    {
      term: "幂等性",
      definition: "同一个操作被重复提交时，不会产生额外的业务副作用。",
    },
  ],
};
const live: ReadingContent = {
  overview:
    "本次技术分享录播围绕服务设计、故障排查和开发效率展开，按话题整理主要结论与观众问答。",
  chapters: [
    {
      time: 180,
      title: "服务边界与日常开发",
      text: "从具体使用场景确定服务边界，先把最常见的路径做清楚，再按实际需求拆分模块。",
    },
    {
      time: 1350,
      title: "如何定位线上故障",
      text: "结合日志、指标和请求链路缩小范围，优先验证能被观测到的假设。",
    },
    {
      time: 2700,
      title: "观众问答与经验分享",
      text: "围绕技术选型与团队协作回答问题，强调用可复现的任务评估工具的实际收益。",
    },
  ],
  transcript: [
    {
      time: 180,
      text: "今天先聊服务边界。不要仅仅因为某个架构流行，就把一个还很简单的系统拆成许多服务。",
    },
    {
      time: 1350,
      text: "排查故障时先列出已知事实，再提出可以验证的假设。日志需要关联到具体请求，否则很难还原现场。",
      approximate: true,
    },
    {
      time: 2700,
      text: "有观众问怎么选择开发工具。建议用自己最常做的几项任务来比较，记录完成时间和返工情况。",
    },
  ],
  glossary: [
    {
      term: "可观察性",
      definition: "通过日志、指标和链路信息理解系统内部状态的能力。",
    },
    {
      term: "服务边界",
      definition: "一个服务承担的职责范围，以及它与其他模块之间约定的接口。",
    },
  ],
};

export function readingContent(id: string, title = "新视频"): ReadingContent {
  if (id === "mvcc") return mvcc;
  if (id === "agent") return agent;
  if (id === "live") return live;
  return {
    overview: `这是《${title}》的模拟阅读样本。内容按核心观点、实践方法和复盘建议组织，用于体验总结、原文查找和时间定位。此样本不代表原视频的真实内容。`,
    chapters: [
      {
        time: 0,
        title: "核心观点",
        text: "先明确希望解决的问题，再识别影响结果的关键因素。把复杂任务拆为可验证的小步骤，逐步核对每一步的结果。",
      },
      {
        time: 60,
        title: "实践方法",
        text: "从一个最小案例开始，记录输入、过程和输出。遇到偏差时回看原始材料，调整假设后再次验证。",
      },
      {
        time: 120,
        title: "复盘与下一步",
        text: "整理本次的结论、仍有疑问的部分和下一步行动。将有用的经验保存为笔记，便于以后复用。",
      },
    ],
    transcript: [
      {
        time: 0,
        text: `欢迎阅读《${title}》的模拟转录。这段样本文字用于演示查找、复制和定位，不是从原视频提取的真实字幕。`,
      },
      {
        time: 60,
        text: "首先确定目标，然后选择一个最小案例。记录案例的输入和预期输出，每完成一步就检查实际结果。",
      },
      {
        time: 120,
        text: "最后整理结论，记录哪些内容已经验证、哪些问题还需要进一步检查。把下一步行动写清楚。",
      },
      {
        time: null,
        text: "此片段模拟没有可靠时间戳的原文。仍然可以搜索和复制文字，但不能精确定位播放位置。",
      },
    ],
    glossary: [
      {
        term: "最小案例",
        definition: "保留必要条件、能够验证关键假设的简化示例。",
      },
      {
        term: "复盘",
        definition:
          "对照目标与结果，总结已验证的结论、出现的偏差以及后续行动。",
      },
    ],
  };
}
export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const minutes = Math.floor(safe / 60);
  return `${String(minutes).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}
/** This single source is rendered in the reader and downloaded unchanged. */
export function versionBody(content: ReadingContent, version: Version): string {
  const short = version.detail === "简洁";
  const overview = short
    ? content.overview.split("。")[0] + "。"
    : content.overview;
  return (
    `## 内容概述\n\n${overview}\n\n---\n\n## 核心知识点\n\n` +
    content.chapters
      .map(
        (chapter) =>
          `### [${formatTime(chapter.time)}] ${chapter.title}\n\n${short ? chapter.text.split("，")[0] + "。" : chapter.text}`,
      )
      .join("\n\n")
  );
}
export function transcriptBody(passages: Passage[]): string {
  return passages
    .map(
      (p) =>
        `${p.time === null ? "[时间戳不可用]" : `[${p.approximate ? "约 " : ""}${formatTime(p.time)}]`} ${p.text}`,
    )
    .join("\n\n");
}
