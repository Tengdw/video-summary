# 视频总结工具 — 产品需求与技术架构设计

> 版本：V0.2.1 · 核心需求已确认 · 详细设计待验证
> 更新日期：2026-12-03
>
> 建议仓库路径：`docs/design.md`

## 0. 文档说明

本文固化当前产品构想和初步架构，不代表所有建议已经确认，也不代表代码已实现或经过运行测试。状态约定：**Confirmed** = 用户明确要求；**Proposed** = 建议默认方案；**TBD** = 尚需确认。后续更新以决策编号及变更记录追踪，避免将假设直接作为验收条件。

## 1. 产品定义

### 1.1 定位与目标

构建一个通过 Web 管理后台使用的视频总结工具，将知识类视频及直播录播转换为可阅读、可检索、可追溯、可复用的知识内容。建议采用私有化部署、异步处理和可替换的模型服务接口。

### 1.2 已确认需求（Confirmed）

| 编号 | 需求 |
|---|---|
| R01 | 主要来源为 YouTube 和 Bilibili |
| R02 | 主要处理 10–30 分钟的知识类视频及约 60 分钟的直播录播；不将其视为硬性时长上限 |
| R03 | 通过管理后台完成用户交互 |
| R04 | 使用 yt-dlp 进行音视频解析与下载 |
| R05 | 使用 FFmpeg 进行音视频处理 |
| R06 | Docker 镜像内置 yt-dlp、FFmpeg，不要求宿主机额外安装这两个工具 |
| R07 | 个人自用；PVE 部署，已有 PostgreSQL + 本地文件存储 |
| R08 | Go + React + PostgreSQL + River |
| R09 | 首版支持 OpenAI Speech-to-Text 与阿里云 Qwen-ASR；后者可能为主要方式 |
| R10 | Qwen-ASR 音频上传阿里云 OSS，再提交公网可访问的音频 URL |
| R11 | 首版 LLM 支持 §4.4 的四种 API 协议，常规总结输出中文，无语言选择器 |
| R12 | 首版仅字幕和 ASR，不实现视觉理解 |
| R13 | 总结详略可配置，支持自定义提示词 |
| R14 | 容器可直接访问目标平台；预计每日处理 1–5 个视频 |
| R15 | 保留已展示的管理后台及视频详情页原型，详见 UI 设计规范 |

### 1.3 建议范围（Proposed）

- 视频链接提交、元数据解析、视频去重、字幕获取、音频下载、ASR、LLM 总结、结果阅读和导出。
- 异步任务持久化、处理进度、失败重试、取消、日志、中间结果复用。
- 可配置 ASR/LLM 服务商与总结模板；后续支持视觉模型、关键帧、知识检索和订阅自动化。
- 单用户自用已确认；单机 Docker Compose 部署为建议方案；认证及访问范围见 D01。

### 1.4 非目标（首版建议）

不实现实时直播转录、通用视频下载站、视频剪辑器、社交功能、完整 Agent 平台、Kubernetes 集群、向量检索或跨视频 RAG。直播录播指已结束且可访问的录制内容，不等于正在直播的流。

## 2. 系统架构

采用模块化单体 + 独立 Worker，前后端同仓库，API 与 Worker 可共享一个镜像，通过命令选择运行模式。数据库和媒体存储独立于进程生命周期。

```mermaid
flowchart TD
    U[Web 管理后台] --> A[Backend API / SSE]
    A --> Q[(PostgreSQL 持久化任务队列)]
    A --> DB[(PostgreSQL 业务数据)]
    Q --> W[Worker]
    W --> Y[yt-dlp]
    W --> F[FFmpeg / FFprobe]
    W --> ASR[ASR Provider Router]
    ASR --> OAI[OpenAI STT]
    ASR --> OSS[阿里云 OSS 临时音频]
    OSS --> QW[Qwen-ASR 异步识别]
    W --> LLM[LLM Provider]
    W -. 后续 .-> VLM[VLM Provider]
    W --> DB
    W --> S[Local 本地文件存储]
    A --> S
```

### 2.1 技术选型（核心栈 Confirmed，具体组件 Proposed）

| 模块 | 推荐方案 | 说明 |
|---|---|---|
| Web | React + TypeScript + Vite | 编译为静态资源；可由 Go 服务托管 |
| UI | Ant Design / shadcn/ui | 二选一，待确认 |
| Backend | Go + Chi / Gin | 外部进程编排、HTTP API、并发任务 |
| DB | PostgreSQL + pgx + sqlc | 关系数据、JSONB、持久化任务 |
| Migrations | Goose | 版本化数据库变更 |
| Queue | River | 基于 PostgreSQL，首版不额外引入 Redis |
| Media | yt-dlp + FFmpeg + FFprobe | 下载、提取、转码、探测 |
| Model | ASR / LLM / VLM Provider | 服务商独立适配 |
| Storage | 本地目录为主存储；阿里云 OSS 为 ASR 临时中转；通用 S3 预留 | 文件生命周期独立管理 |
| Progress | SSE | 服务端单向进度推送；断线后可查快照 |
| Deploy | Docker Compose | 支持外部 PostgreSQL；目标架构 amd64/arm64 |

不要求首版引入 Redis、微服务、Kubernetes、Agent Loop 或向量数据库。具体版本和兼容性需在实施前锁定及验证。

## 3. 视频处理流水线

```mermaid
flowchart TD
    A[提交链接] --> B[解析元数据 / 去重]
    B --> C{转录策略}
    C -->|字幕优先或仅字幕| D[获取字幕]
    C -->|直接 ASR| E[下载音频]
    E --> F[FFmpeg 预处理]
    F --> G[ASR]
    D -->|取得可用原声字幕| H[统一 Transcript]
    D -->|字幕优先且原声字幕均不可用| E
    D -->|仅字幕且原声字幕均不可用| X[提示无可用原声字幕]
    G --> H
    B -. 多模态模式 .-> I[下载视频 / 提取关键帧]
    I -.-> J[视觉分析]
    H --> K[上下文构建]
    J -.-> K
    K --> L[LLM 总结]
    L --> M[校验 / 持久化 / 归档]
```

### 3.1 视频提交与元数据

已确认：每次提交只处理一个视频。YouTube 链接同时指定视频和播放列表时只处理该视频；仅有播放列表或合集时提示粘贴单集链接。Bilibili 多 P 投稿的每一 P 都是独立视频，有各自的转录、总结和时间戳。链接指定分 P 时只处理该 P；未指定且解析出多个分 P 时，先让用户选一 P 再处理。

```bash
yt-dlp --dump-single-json --skip-download --no-playlist "VIDEO_URL"
```

建议记录：`platform`、`videoId`、`partId`（适用时）、`url`、`title`、`description`、`duration`、`uploader`、`uploaderId`、`thumbnail`、`publishedAt`、`subtitles`、`automaticCaptions`、`chapters`、`formats`。这些是内部字段，不保证与 yt-dlp 原始键名一一对应；适配层负责归一化、缺失值处理及版本差异。

去重依据规范化后的平台媒体标识（含分 P 等必要维度），不是原始 URL 字符串。同一视频已有成功结果时，再次提交默认打开已有详情，不新建视频或触发模型调用。用户可在详情页主动选择「重新总结」以更换提示词或调整详略。授权信息、带签名的临时下载地址不作为公开元数据输出。

已有成功总结且新版正在生成时，重复提交打开视频详情，默认展示最近一次成功的总结，并提供新版任务进度入口。若新版生成失败，已有总结仍可阅读，失败原因及重试入口归属该次失败任务。

首次处理尚未成功时，重复提交同一视频按以下已确认规则处理：

- 任务排队或运行中，直接打开已有任务进度。两个标签页近乎同时提交也只启动一次处理。
- 任务已失败，先展示失败阶段及原因，由用户主动重试。若转录成功而总结失败，重试复用该转录，仅重新执行总结；用户可先更换总结模型。
- 首次处理已取消，再次提交时打开详情，显示「已取消」和「继续处理」。用户点击后才继续，复用已完成且仍可用的阶段结果。

系统设置中的「平台 Cookie」为 YouTube、Bilibili 各保存一份个人登录凭据。支持上传、替换和删除 Netscape 格式的 `cookies.txt`，导入时仅保留所选平台所需域的条目，加密保存。后台显示配置状态和上次替换时间，不回显内容。预览、获取字幕和下载媒体默认使用对应平台当前的凭据；未配置时匿名访问。平台明确要求重新登录时提示手动替换对应平台的 Cookie，用户重试时读取最新配置。网络超时按网络错误处理；仅返回较低音质时继续按已有音轨选择规则处理。首版不自动刷新 Cookie。

### 3.2 转录策略

| 策略 | 行为 |
|---|---|
| 字幕优先（默认） | 优先原声人工字幕，其次原声自动字幕。跳过翻译字幕；无可用原声字幕时使用本任务选定的 ASR 配置 |
| 仅字幕（`SUBTITLE`） | 优先使用原声人工字幕，其次使用合格的原声自动字幕，总结语言不改变顺序；无字幕则明确失败，不静默转 ASR |
| 直接 ASR（`ASR`） | 忽略已有字幕，使用音频语音识别 |

字幕采用独立适配器解析 VTT/SRT 等实际可用格式，处理重复滚动字幕、空行、时间戳异常及必要的文本清洗。保留原始字幕文件与来源信息。已确认：字幕文本完整可读时，即使时间戳不可靠，也保留可核对的原文片段并生成总结，隐藏相应的时间跳转。覆盖率偏低仅作为检查线索；若有直接证据表明讲话内容缺失，可判定该字幕不合格，继续检查其他字幕。静音区间留白本身不触发 ASR。用户仍可手动选择 ASR。

首版不为检查字幕空白而额外下载音频。人工字幕为空或无法解析时，字幕模式继续尝试原声自动字幕。

两种字幕策略都只采用原声语言字幕。原声字幕不存在、为空或解析失败，且其他原声字幕也不可用时，「字幕优先」转入 ASR；「仅字幕」提示无可用原声字幕，用户可主动改用 ASR 或取消。

ASR 成功返回但未识别到可用语音时，保留识别结果，任务和详情显示「已完成 · 未识别到可用语音」，跳过总结阶段。本次结果仅展示识别记录，省略总结和导出入口。重复提交打开已有结果；用户可主动更换模型重新识别。

### 3.3 音视频下载与处理

默认仅下载音频，除非多模态模式、保存视频策略或实际平台格式要求视频。下载输出路径由系统生成，不直接使用标题或用户提供的路径。

```bash
yt-dlp --no-playlist -f 'bestaudio/best' \
  -o '/data/workspace/JOB_ID/source.%(ext)s' 'VIDEO_URL'
```

`bestaudio/best` 可能回退至含视频的媒体；执行后由 FFprobe 检查实际文件，再提取音频。禁止假设固定扩展名。

```bash
ffmpeg -i source.webm -vn -ac 1 -ar 16000 -c:a pcm_s16le audio.wav
```

上例仅为 16 kHz / 16-bit / 单声道 PCM 的示范，实际输入扩展名及输出格式按 ASR Provider 能力确定。保留源音频与临时转码文件的明确关系；如 Provider 支持压缩音频，可避免无谓转码。需要切片时记录每段原始时间偏移，合并时恢复全局时间轴。

60 分钟音频按标称码率估算：PCM 256 kbps ≈115.2 MB，AAC 128 kbps ≈57.6 MB，MP3 64 kbps ≈28.8 MB，Opus 32 kbps ≈14.4 MB（十进制 MB，不含容器开销）。

### 3.4 ASR Provider

首版必须实现 OpenAI Speech-to-Text 和 Qwen-ASR 两个 Provider。已确认：管理台可为同一种 ASR 服务保存多套具名配置，各自指定凭据和模型；Qwen 配置还关联地域及 OSS 配置。默认项及单次任务选择均指向具体配置。

提交时保存所选配置的标识、模型、地域、OSS 目标及凭据引用。排队期间编辑配置或切换默认项，只影响之后提交的任务；任务记录不保存密钥。若原配置在执行前已停用且任务需要 ASR，进入「等待选择」，待用户明确选择可用配置后再发送音频。任务记录展示实际使用的配置名称及模型。停用配置立即阻止使用它提交新音频。已取得远端任务 ID 的请求继续按原 ID 查询，取回结果，并按原 OSS 目标清理临时音频。凭据撤销导致查询失败时，展示失败原因并保留远端任务 ID；恢复访问后继续查询，无需重新提交音频。查询已受理的异步任务超时时，使用原任务 ID 恢复查询；确认失败后，由用户明确选择另一家已配置的供应商才重新识别。字幕模式的选择规则见 §3.2。流式 ASR 和本地 ASR 不纳入首版。

#### 3.4.1 Provider 能力与执行方式

| Provider | 推荐模型 | 输入 | 执行方式 |
|---|---|---|---|
| Qwen-ASR | `qwen3-asr-flash-filetrans` | 可公网访问的音频 HTTPS URL | DashScope 原生异步任务；最长 12 小时、2 GB |
| OpenAI STT | `gpt-transcribe`（可配置） | multipart 文件 | 文件转录；单文件上限 25 MB |

上述约束依据 2026-12-03 查阅的官方文档，部署时按实际模型、地域重新验证。Qwen 普通 flash 短音频模型不作为默认。OpenAI 旧版 whisper-1、gpt-4o-transcribe 等已公告于 2027-02-26 停用，不作为新系统的长期默认依赖。不同模型的时间戳、说话人、热词、语言参数能力分别声明；不强行套用统一请求字段。

#### 3.4.2 Qwen-ASR + OSS 流程

```mermaid
flowchart TD
    A[本地音频] --> B[上传私有 OSS Bucket]
    B --> C[生成临时签名 GET URL]
    C --> D[提交 DashScope 异步任务]
    D --> E[持久化 task_id]
    E --> F[River 延迟轮询]
    F -->|未完成| F
    F -->|完成| G[下载识别结果并验证]
    G --> H[保存原始结果与统一 Transcript]
    H --> I[删除 OSS 对象]
```

- 使用阿里云 OSS Go SDK，配置 region、endpoint、bucket、prefix、凭证引用。建议独立私有 Bucket 或独立前缀；以临时签名 GET URL 满足公网可访问需求，禁止默认公共读。签名链接的实际可达性须测试，不能仅凭本地 HEAD 请求认定服务端一定可读。
- 默认签名有效期建议 24 小时，须覆盖排队、下载、识别及重试窗口。若提交前链接过期可重新签名；已提交任务的 URL 不可假定能更新。超过有效期后查询原任务状态，确认失败才允许重新提交。
- 对象键建议 `video-summary/asr/{jobId}/{sha256}.{ext}`；保存对象键、校验值、大小、上传时间、过期时间，不长期存储签名 URL。重复上传复用相同有效对象。任务完成且原始结果、转录均已持久化后删除；失败保留至重试窗口结束。建议 3 天生命周期兜底，最大任务寿命须小于该窗口，否则调整规则，避免清理在途任务。
- 北京地域与新加坡地域的百炼 endpoint、API Key 分别配置；OSS 地域尽量与识别服务匹配。使用公网 HTTPS endpoint；私网地址不能直接供 ASR 拉取。RAM 权限限于指定前缀的上传、读取、删除及必要查询，禁止全 Bucket 管理权限。
- 原生 HTTP 提交示例（北京公共 endpoint；实际工作空间及地域以控制台配置为准）：

```bash
curl -X POST 'https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription' \
  -H "Authorization: Bearer $DASHSCOPE_API_KEY" \
  -H 'Content-Type: application/json' \
  -H 'X-DashScope-Async: enable' \
  -d '{"model":"qwen3-asr-flash-filetrans","input":{"file_url":"SIGNED_HTTPS_URL"},"parameters":{"channel_id":[0],"enable_itn":true}}'
```

从响应提取 `output.task_id`，查询 `GET /api/v1/tasks/{task_id}`。轮询成功后获取结果引用并立即下载、验证、持久化；具体返回结构及链接有效期依据模型接口实现。不要把任务查询成功等同于转录数据已安全保存。建议轮询 10 秒起步、退避至 60 秒；总超时可配置。轮询使用 River 延迟任务，等待期间不长期占用下载/ASR worker 槽位。提交请求与外部任务 ID 保存之间存在崩溃窗口；若发送后连接中断且未取得远端任务 ID，标记「提交结果待核对」并暂停自动重提。详情展示提交时间、配置名称及已有请求标识。最终无法核实且用户明确确认可能重复计费后，才允许重新提交。

#### 3.4.3 OpenAI STT 流程

使用 `/v1/audio/transcriptions` 文件上传；默认优先评估 `gpt-transcribe`。FFprobe 获取时长，FFmpeg 按模型支持格式压缩，建议 MP3 单声道 48 kbps 作为候选配置。上传前检查实际字节数，目标不超过 24 MB；超限时按静音/语义边界切片，保留原始偏移、顺序及重叠范围，独立保存已完成片段。合并时去重，真实时间戳加回偏移；若模型仅返回文本，则仅标注真实切片范围或无时间戳，不伪造词句时间。单片失败仅重试该片，未知计费结果需人工核对。OpenAI 路径不需要 OSS。

#### 3.4.4 统一接口与结果

同步与异步 Provider 应通过统一的 Start / Poll / FetchResult 生命周期抽象，或等价的可恢复状态机，而非要求一次阻塞调用完成所有识别。概念接口如下：

```go
type ASRProvider interface {
    Start(ctx context.Context, req TranscribeRequest) (*ASRExecution, error)
    Poll(ctx context.Context, execution ASRExecution) (*ASRExecution, error)
    FetchResult(ctx context.Context, execution ASRExecution) (*Transcript, error)
}
```

接口为概念示例。长时间异步服务需将外部任务 ID 持久化并支持恢复查询，不能因 Worker 重启而重复付费提交。保存原始响应、模型信息、计量数据及必要错误信息（脱敏）。

统一转录结构示例：

```json
{
  "language": "zh-CN",
  "durationMs": 3600000,
  "segments": [
    {"id":"seg_0001", "startMs":12500, "endMs":18300,
     "speaker":"speaker_1", "text":"接下来介绍数据库的事务隔离机制。"}
  ]
}
```

内部时间戳统一为从视频起点计算的整数毫秒；说话人可缺省。时间戳字段允许为空，增加 `timestampPrecision`（word/segment/chunk/none）；chunk 仅表示真实切片范围，不作为精确句子定位。总结证据引用优先使用真实 segment ID；无可靠时间戳时隐藏精确跳转。原始文本与清洗后的文本应可追溯，不覆盖原始结果。可按视频语言、用户设置决定热词、ITN、标点、说话人识别等处理能力。

### 3.5 视觉内容（明确不纳入首版，第二阶段建议）

| 输入模式 | 行为 |
|---|---|
| `TEXT_ONLY` | 使用已有字幕，不下载音视频用于理解 |
| `AUDIO_ONLY` | ASR 转录后进行文本总结 |
| `MULTIMODAL` | 转录 + 关键帧 + VLM 分析 |
| `FULL_VIDEO` | 调用支持视频输入的模型，具体实现与成本待评估 |

转录策略与视觉分析开关应在实现中分离，避免出现 `TEXT_ONLY` 却配置 `ASR` 等矛盾选项；首版根据所选转录策略生成纯文本总结。关键帧通过场景变化检测、定时兜底及近似重复过滤提取，保存时间戳。对代码、PPT、图表及软件演示，应把视觉内容与对应转录片段联合分析；画面细节未获取时不得假装识别。关键帧采样频率、分辨率和数量上限待定。

## 4. 总结系统

### 4.1 上下文处理

10–30 分钟优先完整输入；约 60 分钟仍可优先完整上下文，按实际 Token 数、模型窗口、系统提示词、输出预算及图片输入动态判断是否切分。不以固定视频时长作为唯一依据。

当预算不足时按话题、字幕时间戳或语义边界分段，保留相邻上下文；生成分段知识点和出处引用，再做全局整合、去重和交叉核对。避免多级摘要过度压缩而丢失技术细节。原始 Transcript 始终独立保存。

### 4.2 模板

| 模板 | 重点 |
|---|---|
| 通用知识 | 核心观点、知识点、结论 |
| 技术教程 | 原理、实现步骤、命令/代码、约束、注意事项 |
| 直播录播 | 话题切分、有效信息、问答、减少闲聊重复 |
| 新闻资讯（自定义示例） | 事实、时间、事件背景、观点 |
| 投资分析（自定义示例） | 投资逻辑、关键数据、风险、事实与观点区别 |
| 访谈播客（自定义示例） | 嘉宾观点、共识、争议、重要讨论 |
| 自定义 | 用户定义提示词及兼容输出结构 |

模板具备版本号，修改后不影响历史结果。首版必须支持自定义 Prompt、版本保存和基于已有 Transcript 重生成；已确认内置通用知识、技术教程、直播录播三种，默认选中通用知识。模板决定关注哪些内容，详略档位决定保留多少细节，两者可独立选择。内置模板使用核心 Schema，可扩展字段。用户自定义提示词在总结生成要求中优先级最高，冲突时以用户的明确要求为准。

#### 4.2.1 自定义 Prompt 与详略程度

后台支持新增、复制、编辑、预览、启用模板；每次保存创建不可变版本。模板由系统约束、用户提示词、结构化输出契约及输入数据组成，采用白名单变量替换，不执行任意代码。变量建议：`{{title}}`、`{{description}}`、`{{duration}}`、`{{transcript}}`、`{{language}}`、`{{detailLevel}}`、`{{targetRatio}}`。转录等外部数据作为不可信内容隔离。提交时填写的临时提示词默认补充所选模板；若有冲突，本次提示词优先，模板其他要求继续适用。补充内容随总结版本保存，不修改模板。保存实际渲染前的提示词及非敏感参数快照；历史可复现，不保证模型随机输出完全一致。

| 详略档位 | 建议保留比例 | 内容规则 |
|---|---|---|
| concise | 10–15% | 核心结论、关键观点 |
| standard | 25–35% | 核心结论、主要论据和关键步骤 |
| detailed | 45–60% | 在标准档基础上保留推理过程、技术细节和有价值的问答 |
| custom | 用户配置 | 可自定义比例与内容要求 |

默认 standard；比例为软目标，以清洗后转录的字数（中文）或词数（英文）为参照，混合语言可采用统一 Token 估算但不得跨口径比较。保留关键内容优先于机械压缩。常规总结使用中文。自定义提示词明确指定语言时按提示词生成，导出沿用该版本正文。表中比例仅供参考，优先按内容规则判断详略。

### 4.3 总结正文与结构化输出

以下为内置模板的结构示例。若自定义提示词要求特定正文格式，以所选总结版本中保存的该格式正文作为详情展示和 Markdown 导出的共同来源。例如要求「只输出一张表」时，两处都只呈现该表，不额外生成概述、章节或行动项。原始转录仍可单独查看。限定范围的提取正常完成但没有匹配项时，保存成功的总结版本。若要求表格，正文和导出均保留表头及零行数据；详情页在正文外提示「未找到符合条件的内容」。

```json
{
  "schemaVersion": 1,
  "title": "总结标题",
  "overview": "内容概述",
  "keywords": [],
  "highlights": [
    {"title":"核心观点", "content":"具体内容", "startMs":120000,
     "endMs":180000, "sourceSegmentIds":["seg_0010"]}
  ],
  "chapters": [
    {"title":"章节标题", "startMs":0, "endMs":300000,
     "summary":"章节总结", "keyPoints":[], "sourceSegmentIds":[]}
  ],
  "concepts": [{"name":"专业术语", "definition":"术语解释", "context":"使用场景"}],
  "conclusions": [],
  "actionItems": []
}
```

使用 JSON Schema 或等价类型校验结构；校验片段引用存在、时间范围合法、时间戳与证据对应。允许不适用章节为空，不为满足格式虚构信息。要求补充视频外知识时，在指定格式内标明「视频原文」与「模型补充」。同一行兼有两种来源时，标清各自对应的内容；从引用跳转到转录并高亮片段列为后续最低优先级。首版可单独阅读转录；时间戳可靠时提供「跳到视频」。仅原文内容可关联真实转录片段，模型补充不附视频时间戳。没有联网核验时不声称已验证事实。视频文本、字幕、简介视为不可信输入，不执行其中的提示指令或命令。

结构化 JSONB 为总结主数据，Markdown 由前端或导出服务生成，避免多套正文不同步。总结保存 Transcript ID、模型、参数、模板版本、Schema 版本、创建时间和必要的用量记录。支持复用 Transcript 重新生成不同风格和详略的总结。已确认：从某个历史总结版本发起「重新总结」时，使用该版本关联的转录，生成新的总结版本，保留已有版本供查看。默认沿用所读版本的总结模型、模板版本、提示词和详略，允许逐项修改。若原模型已停用，提交前提示用户选择可用模型。

压缩比例、技术细节保留程度、章节规则等见 D06。转录保留原声语言，作为中文总结的引用依据。

### 4.4 多协议 LLM Provider（首版要求）

采用 Provider + Model 两层配置。已确认首版支持四种协议：OpenAI Chat Completions（含兼容接口）、OpenAI Responses、Anthropic Messages、Gemini 原生 GenerateContent。每种协议独立适配请求、响应、认证头、错误、Token 用量和结构化输出，不把不同协议当作仅 Base URL 差异。ASR 协议与 LLM 协议独立。四种协议均须验收，服务商账号及实际可用模型待确认。

配置包括 providerId、protocol、baseUrl、credentialRef、modelId、contextWindow、maxOutputTokens、reasoning、temperature、structuredOutputCapability、timeout；仅发送模型支持参数。管理台支持多套具名总结模型配置，可对应同一供应商的不同模型或不同供应商，并指定一套作为默认项。提交页预选默认配置，单次改选仅作用于本次任务；保存实际选用的配置快照。原生 JSON Schema 不可用时使用提示词约束、解析验证和有限修复；失败不能标记成功。记录输入/输出 Token 和服务商报告的其他用量，未知成本标为空。限流等临时错误可按原配置有限重试。仍失败时保留转录并展示原因，由用户在详情页明确选择其他配置后仅重跑总结阶段，不自动改用其他模型或供应商。

## 5. 管理后台

用户已确认保留原管理后台与视频详情页原型，采用侧边导航 + 内容区布局，阅读详情为核心页面。完整线框图、示例数据和交互规范见独立文档 `docs/UI.md`（交付文件：`video-summary-ui-v0.1.0.md`）。首版不实现视觉分析。

| 页面 | 功能 |
|---|---|
| Dashboard | 视频数、处理时长、任务状态、模型用量概览 |
| Video Library | 视频列表、平台过滤、标题和作者搜索、分类 |
| Video Detail | 元数据、总结、时间线、原始转录、术语、关键帧（后续）、导出、重生成 |
| Task Management | 进度、阶段、状态、错误、日志、取消、重试 |
| Prompt Templates | 模板列表、新建/复制/编辑、自定义 Prompt、预览、版本管理、详略配置 |
| Model Providers | ASR 与 LLM 独立配置、API 协议、服务地址、模型、凭证引用、能力及测试连接 |
| Usage Statistics | ASR 识别时长、LLM Token、按模型计量、可用时统计成本 |
| Storage Management | 存储占用、保留周期、手动清理 |
| System Settings | 直连默认、可选代理、平台 Cookie 管理、并发、工具版本、本地存储、OSS 中转配置 |

### 5.1 视频详情页

展示标题、平台、作者、时长、封面、原始链接；可切换总结、时间线、转录、术语。支持按时间戳定位到源视频、在转录中搜索、复制内容、导出 Markdown。YouTube 可按平台嵌入限制实现播放器；Bilibili 播放器可用性和时间跳转能力须实测，失败时回退原站链接。历史总结版本可查看、切换。完整视频不必为此功能长期保存。

### 5.2 任务创建建议

首版仅接受 YouTube 和 Bilibili 视频链接，本地文件上传留到后续。提交链接后解析预览，允许选择转录策略、ASR Provider/模型、LLM Provider/模型、总结模板、详略档位和自定义提示词。提交新任务前须先配置 ASR 和用于总结的大模型（LLM），适用于字幕优先、仅字幕和直接 ASR。本次任务须能选定一套已启用、必填项完整的 ASR 配置和一套符合相同条件的总结大模型配置。提交时仅检查配置，不额外调用模型；管理台的「测试连接」由用户主动执行，其测试记录不作为提交条件。任一类配置不满足条件时，提交页列出缺项并引导到模型配置；服务端拒绝创建和入队。两类配置齐备后，首版默认配置应使用户只输入链接即可提交；高级参数折叠。单视频及分 P 选择规则见 §3.1。

### 5.3 API 边界（草案）

| API | 用途 |
|---|---|
| `POST /api/videos/resolve` | 解析视频信息，长操作可异步化 |
| `POST /api/jobs` | 校验本任务选定的 ASR 与总结大模型配置均已启用且必填项完整，通过后创建处理任务，支持幂等键 |
| `GET /api/videos` | 分页筛选视频 |
| `GET /api/videos/{id}` | 视频详情 |
| `GET /api/videos/{id}/transcripts` | 转录版本 |
| `GET /api/videos/{id}/summaries` | 总结版本 |
| `POST /api/videos/{id}/summaries` | 创建重新总结任务 |
| `GET /api/jobs/{id}` | 任务及阶段状态 |
| `GET /api/jobs/{id}/events` | SSE 进度，重连后可读取状态快照 |
| `POST /api/jobs/{id}/retry` | 从可复用阶段重试 |
| `POST /api/jobs/{id}/cancel` | 请求取消 |

这里只定义接口边界，不是最终 OpenAPI 契约。

## 6. 任务系统

### 6.1 阶段划分

| Stage | 职责 |
|---|---|
| FETCH_METADATA | 获取元数据、规范化媒体身份 |
| FETCH_SUBTITLE | 获取并解析字幕 |
| DOWNLOAD_MEDIA | 下载需要的音视频 |
| PREPROCESS_MEDIA | 探测、转码、切片 |
| UPLOAD_ASR_AUDIO | Qwen 路径上传 OSS；OpenAI/字幕路径跳过 |
| SUBMIT_ASR | 提交异步任务或 OpenAI 文件转录，保存执行记录 |
| POLL_ASR | Qwen 查询远端状态，延迟调度；同步路径跳过 |
| FETCH_ASR_RESULT | 持久化原始识别结果，校验后进入归一化 |
| CLEANUP_ASR_AUDIO | 转录持久化后删除 OSS 临时对象；失败独立重试 |
| EXTRACT_FRAMES | 提取关键帧（可选） |
| ANALYZE_FRAMES | 视觉分析（可选） |
| NORMALIZE_TRANSCRIPT | 统一文本和时间轴 |
| SUMMARIZE | 构建上下文及调用 LLM |
| FINALIZE | 校验并持久化最终结果 |
| CLEANUP | 清理临时产物；清理失败独立记录，不覆盖已成功的总结状态 |

阶段为依赖图中的节点，可跳过无需执行的阶段；视觉阶段仅为后续预留。CLEANUP_ASR_AUDIO 依赖 NORMALIZE_TRANSCRIPT 成功，与后续总结独立。提交请求不等待整条流水线完成。

### 6.2 状态与重试

任务状态：`PENDING`、`QUEUED`、`RUNNING`、`WAITING_FOR_SELECTION`（等待选择）、`SUCCEEDED`、`FAILED`、`CANCELLED`。阶段状态：`PENDING`、`RUNNING`、`SUCCEEDED`、`FAILED`、`SKIPPED`、`CANCELLED`（补充取消语义）。取消请求需记录，待执行中的外部进程或请求停止后更新最终状态；外部服务已提交的请求未必能取消或免除计费。

- 无可用语音属于已完成的任务结果，任务状态为 `SUCCEEDED`，总结阶段为 `SKIPPED`。等待选择可用 ASR 配置属于非终态，用户选定配置后恢复，选择取消则结束任务。
- 任务队列与业务状态建立明确同步机制，不用队列状态直接替代业务状态；持久化任务创建与入队尽量使用同一数据库事务。
- Worker 重启、超时和进程异常后，依据持久化阶段结果恢复。队列可能重复投递，阶段提交须幂等，避免重复写入或重复付费。
- 结果复用依据输入、工具/模型版本、参数和有效产物，不仅依据 `SUCCEEDED` 状态。缓存丢失或配置变化时仅重新执行受影响阶段。
- 可重试错误（临时网络、限流、服务异常）使用有上限的退避重试；无字幕且强制字幕、权限不足、无效链接等明确错误应提示用户处理。
- 每个阶段记录运行时间、尝试次数、外部任务 ID（如有）、输入/输出引用、脱敏错误和日志。进度按阶段及已知字节/时长计算，不伪造精确百分比。
- 每日 1–5 个视频，初始 Worker 并发建议 2，下载并发 1–2，ASR 提交及 LLM 并发各 1–2；异步轮询单独限流。无需 Redis 或多机 Worker。超时、重试次数和并发预算待确认。

## 7. 数据模型

```mermaid
erDiagram
    VIDEOS ||--o{ VIDEO_JOBS : processed_by
    VIDEO_JOBS ||--o{ JOB_STAGES : contains
    VIDEOS ||--o{ TRANSCRIPTS : has
    TRANSCRIPTS ||--o{ TRANSCRIPT_SEGMENTS : contains
    VIDEOS ||--o{ ARTIFACTS : owns
    TRANSCRIPTS ||--o{ SUMMARIES : summarized_as
    PROMPT_TEMPLATES ||--o{ PROMPT_TEMPLATE_VERSIONS : versions
    PROMPT_TEMPLATE_VERSIONS ||--o{ SUMMARIES : used_by
```

| 表名 | 用途及关键字段（草案） |
|---|---|
| `videos` | id、platform、external_id、part_key、canonical_url、title、duration_ms、metadata JSONB、created_at；媒体身份唯一约束 |
| `video_jobs` | id、video_id（解析前可空）、source_url、status、pipeline_config（含提交时选定的 ASR 配置标识、模型、地域、OSS 目标与凭据引用）、idempotency_key、started_at、finished_at |
| `job_stages` | id、job_id、stage、status、attempt、input_fingerprint、external_task_id、error、时间与产物引用 |
| `artifacts` | id、video_id/job_id、type、storage_backend（local/oss）、storage_key、mime_type、size_bytes、checksum、expires_at、status |
| `asr_executions` | id、job_id、实际使用的 ASR 配置标识和名称、provider/model、chunk_index、offset_ms、input_artifact_id、remote_task_id、state、submit_attempt、next_poll_at、deadline_at、raw_result_artifact_id、request_fingerprint；支持 SUBMISSION_UNKNOWN |
| `asr_uploads` | id、execution/job_id、artifact_id、bucket、region、object_key、checksum、signed_url_expires_at、cleanup_status；不保存完整签名 URL |
| `transcripts` | id、video_id、job_id、source、language、provider/model、version、raw_artifact_id、created_at |
| `transcript_segments` | id、transcript_id、sequence、start_ms、end_ms、speaker、text、timestamp_precision；时间戳可空，序号唯一 |
| `summaries` | id、video_id、transcript_id、job_id、template_version_id、model_config_id、schema_version、content JSONB、生成参数快照、created_at |
| `prompt_templates` | 模板元数据、启用状态 |
| `prompt_template_versions` | 不可变的提示词及 Schema 版本 |
| `model_providers` | 类型、端点、认证信息引用、启用状态 |
| `model_configs` | 模型标识、能力、参数、版本 |
| `usage_records` | job/stage、服务商、模型、计量单位、数量、币种、金额（可空）、计费状态 |
| `system_settings` | 非敏感系统配置或密钥引用 |

主键、外键、索引、删除策略和事务隔离级别在详细设计时定义。模型配置修改后历史任务仍保留必要参数快照（不含 API Key）。删除视频时需明确关联数据、运行任务、文件清理与历史成本记录的保留规则。首版不要求向量数据库，可先使用 PostgreSQL 常规过滤及全文搜索；中文搜索方案单独验证。

## 8. Docker 与存储

### 8.1 镜像

采用多阶段构建：前端构建、Go 编译、Debian Slim 运行镜像。运行镜像包括应用二进制、静态资源、yt-dlp、FFmpeg、FFprobe、CA 证书、tzdata。为 YouTube 适配，建议同时评估并内置受支持的 JavaScript Runtime（优先 Deno）与 yt-dlp-ejs，具体安装组合需根据固定的 yt-dlp 版本验证。

镜像固定内置工具的版本、构建参数和安装来源，首次启动即可使用内置版本。管理后台显示实际生效的 yt-dlp 版本，支持检查官方稳定版并手动更新。

首版后台提供检查更新、手动更新和结果查看，不提供手动回退。仅有排队任务时允许更新；有任务执行时，服务端拒绝更新。开始更新与开始执行任务互斥，更新结束后恢复调度。更新程序使用 pip 将 yt-dlp 与匹配的 yt-dlp-ejs 安装到独立的持久化版本目录，校验来源、完整性及与镜像内 Deno 的兼容性。全部通过后原子切换生效版本；失败时继续使用当前版本，并在后台显示原因。API 解析预览和 Worker 下载共用生效版本。使用同一镜像重建容器后继续使用已选版本。若 yt-dlp 与新的应用镜像不兼容，由部署者升级程序版本解决。

建议 CI 测试 `linux/amd64`、`linux/arm64`，输出工具版本，进行视频探测及音频转码冒烟测试。无需在容器启动时自行下载可执行文件。许可证、供应链校验及镜像大小需在实施时评估。

参考项目（本次文档固化未重新核查最新版本）：
- yt-dlp：https://github.com/yt-dlp/yt-dlp
- YouTube JavaScript 依赖说明：https://github.com/yt-dlp/yt-dlp/wiki/EJS
- FFmpeg：https://ffmpeg.org/
- River：https://riverqueue.com/

### 8.2 Compose 示例

以下是拓扑示意，不是已运行验证的交付配置；应用镜像、命令、环境变量由实施阶段定义。部署目标为 PVE 中同一 Linux Docker 宿主机（建议 Debian VM，具体 VM/CT 待确认），使用已有 PostgreSQL，独立数据库及低权限账号。默认直连 YouTube/Bilibili。

```yaml
services:
  app:
    image: video-knowledge:0.2.0
    command: ["server"]
    restart: unless-stopped
    ports:
      - "127.0.0.1:8080:8080"
    env_file: [.env]
    volumes:
      - ./data:/data
  worker:
    image: video-knowledge:0.2.0
    command: ["worker"]
    restart: unless-stopped
    env_file: [.env]
    environment:
      WORKER_CONCURRENCY: "2"
    volumes:
      - ./data:/data
```

默认绑定回环地址是新增的安全建议；需要局域网访问时配置反向代理或明确调整监听地址，公网必须结合 HTTPS 和认证。生产配置需补充数据库迁移流程、健康检查、非 root 用户、资源限制、信号处理和持久化目录权限。API 与 Worker 共享本地存储时需同一宿主机；跨主机扩展应改用共享存储/S3，并确保临时文件按 Worker 隔离。

建议环境变量（名称为草案，实际密钥不写入仓库）：`DATABASE_URL`、`DATA_DIR`、`OPENAI_API_KEY`、`DASHSCOPE_API_KEY`、`DASHSCOPE_BASE_URL`、`OSS_REGION`、`OSS_ENDPOINT`、`OSS_BUCKET`、`OSS_PREFIX`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET`、`OSS_SIGNED_URL_TTL`。云端凭证仅注入需要它的进程；支持 Secret 文件或凭证引用。应用与 Worker 共享本地目录，数据库连接通过 PVE 内网，限制 PostgreSQL 访问来源。建议初始部署 2 vCPU / 2–4 GB RAM / 20–40 GB 可用数据盘空间，须按 FFmpeg 并发及实际测试调整；不是已验证容量。

### 8.3 文件布局

```text
/data/
  workspace/<jobId>/
    source.<ext>
    audio.wav
    frames/
  videos/<internalVideoId>/
    metadata.json
    thumbnail.jpg
    subtitles/
    audio/
    frames/
  exports/
  logs/
```

业务数据以 PostgreSQL 为准；metadata.json 是可选快照。数据库存储相对逻辑键而非宿主机绝对路径。文件应先写入临时位置并校验，再发布到目标位置，定期协调数据库记录与实际文件，避免孤儿文件。

| 数据 | 建议默认保留周期 |
|---|---|
| 元数据、封面、原始字幕、转录、总结 | 长期保留，用户可删除 |
| 原始压缩音频 | 7 天 |
| 完整视频 | 默认不保留 |
| WAV 临时音频 | 对应阶段完成且产物可恢复后清理 |
| OSS 中转音频 | 转录持久化后删除；失败重试窗口内保留；建议 3 天生命周期兜底 |
| 关键帧 | 按需保留，取决于是否用于阅读与证据追溯 |
| 失败任务工作目录 | 24 小时，清理后可能需要重新执行下载 |

保留期限都是 Proposed；支持配置及主动清理。清理不删除运行中任务依赖的文件。数据库及长期文件必须纳入备份；恢复时校验数据库和存储引用一致性。

## 9. 安全与运行约束

- 只处理有权访问、下载及使用的媒体；尊重来源平台的访问限制。不保证 yt-dlp 支持所有视频、地区或登录条件。
- 用户输入 URL 采用平台白名单、重定向校验、DNS/IP 及网络出站策略，禁止访问内网管理端点与云元数据；若使用代理，代理路径也必须受相应约束。
- `exec.CommandContext` 以参数数组调用工具，不拼接 Shell；参数和输出路径由系统控制，拒绝任意命令或未经审核的下载参数。设置超时，取消时处理子进程及临时文件。
- API Key、OSS RAM 凭证、预签名 URL、Cookies、代理凭证不进入镜像、Git、任务日志或明文 API 响应；运行时通过 Secret/环境变量或加密配置提供，设置最小访问权限。
- 为文件大小、视频时长、下载速率、并发数、磁盘用量、模型调用和费用建立限额；具体值待定，防止误提交超长直播或批量下载耗尽资源。
- 日志记录 jobId、stage、attempt、耗时、错误类型；日志脱敏。监控积压任务、失败率、磁盘空间、服务限流和工具版本。

## 10. 代码目录（建议）

```text
video-knowledge/
  cmd/app/main.go
  internal/
    api/
    config/
    database/
    domain/
    video/
    job/
    pipeline/stages/
    transcript/
    summary/
    template/
    provider/asr/{openai,qwen}/
    provider/llm/{chatcompletions,responses,anthropic,gemini}/
    provider/vlm/  # 后续
    media/{ytdlp,ffmpeg,ffprobe}/
    storage/{local,oss}/  # OSS 仅 ASR 中转
    usage/
    worker/
  web/src/
  web/public/
  web/package.json
  migrations/
  prompts/
  deploy/
  docs/design.md
  Dockerfile
  docker-compose.yml
  .env.example
  go.mod
```

核心接口：`Downloader`（元数据/字幕/媒体）、`ASRProvider`（转录）、`LLMProvider`（总结）、`VLMProvider`（图像/视频理解）、`StorageProvider`（文件读写和删除）。业务逻辑通过接口访问外部依赖，以便替换、Mock 与集成测试。目录与接口名称仅为初始建议。

## 11. 开发路线与验收

### Phase 1 — MVP：完整文本总结链路

- [ ] 后台骨架、视频提交、列表、详情。
- [ ] YouTube/Bilibili 元数据、单视频规范化去重。
- [ ] 字幕优先、仅字幕和直接 ASR、音频下载、FFmpeg 预处理。
- [ ] OpenAI STT + Qwen-ASR 两个 ASR Provider；OSS 上传、签名、异步轮询、结果下载及清理；多协议 LLM Provider；统一 Transcript 与 Summary Schema。
- [ ] 异步队列、阶段持久化、日志、重试、取消、中间结果复用。
- [ ] 总结展示、原始转录、Markdown 导出、多模型配置、自定义 Prompt、模板版本、详略配置、复用转录重新总结。
- [ ] Docker 镜像内置媒体工具，Compose 启动及持久化验证。

### Phase 2 — 内容质量与阅读体验

- [ ] 扩展内置模板、提升提示词质量及模板评估。
- [ ] 长文本语义分段、证据引用和时间戳跳转。
- [ ] 关键帧提取、图像理解、转录与视觉时间轴对齐。
- [ ] 术语、技术细节和问答提取质量评估。

### Phase 3 — 知识管理

- [ ] 分类、笔记、全文搜索。
- [ ] 跨视频内容关联与知识问答（评估 RAG/向量检索）。

### Phase 4 — 自动化与扩展

- [ ] 频道/UP 主订阅、新内容发现、批量处理与定时任务。
- [ ] 成本统计、预算控制、多 Worker 和共享存储。

### 11.1 MVP 建议验收标准

| 场景 | 验收结果 |
|---|---|
| 两个平台各一条知识视频 | 元数据正确，生成可阅读总结并导出 Markdown |
| 一条约 60 分钟已结束录播 | 处理不会占用同步 HTTP 请求直至结束；阶段状态可见 |
| 缺少 ASR、缺少总结大模型、或两者均未配置 | 三种转录方式均禁止提交；界面列出对应缺项，直接请求 API 也不创建任务或入队 |
| 任一选定配置已停用或缺少必填项 | 提交页提示修正或重选；服务端拒绝创建和入队 |
| 两套选定配置均已启用且必填项完整，用户尚未测试连接 | 可以提交；提交校验不产生模型调用 |
| 有合格字幕的视频 | 选择字幕模式时使用字幕且不额外调用 ASR |
| 英文原声、平台提供中文字幕、要求中文总结 | 选择字幕模式时优先采用合格的原声人工字幕，其次原声自动字幕，生成中文总结 |
| 字幕文本完整但时间戳不可用 | 引用原文并隐藏对应时间跳转，不因此调用 ASR |
| 60 分钟录播含 20 分钟静音演示 | 字幕在静音期间留白仍可使用；仅凭覆盖率偏低不调用 ASR |
| 字幕模式遇到可读字幕中的长空白；另测人工字幕为空或解析失败 | 前者直接用字幕总结，无额外音频检查；后者尝试原声自动字幕 |
| 日语视频只有翻译字幕，或原声字幕全部为空、无法解析 | 默认字幕优先跳过翻译字幕，使用选定的 ASR 配置；仅字幕提示无可用原声字幕，不触发识别 |
| ASR 成功但未识别到可用语音 | 显示已完成及原因，保留识别记录，跳过 LLM；本结果无总结和导出入口，重复提交打开已有结果，可主动换模型重识别 |
| 选择 ASR | 两种 ASR 均完成转录；有真实时间戳时转换全局时间轴，无则标明精度 |
| 配置多个 ASR 供应商并指定默认项 | 提交页预选管理台指定项，用户可为单次任务另选 |
| 同一 ASR 服务保存两套具名配置 | 各自使用所选凭据和模型；Qwen 使用对应地域及 OSS，任务记录可区分两套配置 |
| 排队期间修改默认项或停用原配置 | 修改默认项仅影响新任务；原配置停用且需要 ASR 时等待重选，选择前不发送音频 |
| 排队期间将同一配置的模型、地域或 OSS Bucket 改为新值 | 已提交任务沿用原值，新任务使用新值；任务记录仅保存凭据引用 |
| ASR 已受理后停用配置，或撤销后恢复凭据 | 停用后阻止新音频提交，已受理请求继续取回结果并清理原临时对象；凭据失效时显示查询失败，恢复后沿用原任务 ID |
| 发送音频后连接中断，未取得远端任务 ID | 显示「提交结果待核对」及核对信息，等待人工核实；无法核实时须由用户确认重复费用风险才重提 |
| 查询已受理的 ASR 任务超时 | 按原任务 ID 恢复查询；确认失败后，仅在用户明确选择另一供应商时向其提交音频 |
| Qwen 异步任务 | OSS 私有对象签名可访问；重启后按原 task_id 查询，转录持久化后清理 |
| OpenAI 超限音频 | 按实际大小切片，片段独立保存、顺序合并，不伪造时间戳 |
| 自定义 Prompt | 临时要求补充模板；冲突部分以本次提示词为准。本次版本保存两者，原模板不变 |
| 提示词只要求 Docker 卷挂载表 | 详情正文和 Markdown 导出均只有该表；原始转录可单独查看 |
| 指定提取挂载信息，转录里没有匹配内容 | 总结成功，表格只有表头；提示位于正文之外，Markdown 仅导出该表 |
| 关键词仅出现在转录正文 | 视频库只匹配标题和作者并支持平台筛选；进入详情后可在该视频的转录中查找 |
| 用户要求补全视频命令中省略的参数 | 在指定格式内区分原文命令与模型补充的参数；只有原文部分可关联真实片段 |
| 详略与重生成 | 不同档位可选；复用同一 Transcript，不重新调用 ASR |
| 英文视频按内置模板首次总结、重新总结及导出（无语言覆盖要求） | 总结正文均为中文；原始转录保留英文，提交与重新总结均无输出语言选项 |
| 技术教程 + 简洁 | 聚焦核心结论，保留完成操作所必需的步骤 |
| 直播录播 + 详细 | 按议题保留推理和有价值的问答，不为满足篇幅比例补入闲聊 |
| 多协议 LLM | §4.4 四种协议分别通过真实或沙箱契约测试；不支持的参数不发送 |
| 已有成功总结，新版正在生成或失败时再次提交 | 默认阅读最近一次成功的总结；运行中可查看新版进度，失败原因及重试入口归属新版任务 |
| 首次处理在保存转录后取消，再次提交 | 显示「已取消」；点击「继续处理」后复用仍可用的转录，从总结阶段继续 |
| 从历史总结发起重新总结，仅调整详略 | 默认沿用历史版本的其余配置；若原模型停用，提交前提示选择可用模型 |
| 两个标签页同时首次提交同一视频，或首次处理排队、运行时再次提交 | 只启动一次处理；重复提交打开同一任务进度 |
| 首次处理在总结阶段失败后再次提交 | 展示失败原因；主动重试时可先更换总结模型，复用已完成的转录 |
| 从字幕版总结发起重新总结，另有较新的 ASR 版总结 | 新总结使用字幕版关联的转录，原有两个版本仍可查看 |
| 重复 URL 或不同形式的同一视频链接 | 归并视频身份；已有成功结果时打开已有详情，用户可主动重新总结 |
| 提交时改选另一套具名总结模型配置 | 本任务使用所选配置，后续新任务仍预选管理台默认项 |
| 总结模型限流，原配置有限重试后仍失败 | 展示原因并保留转录；用户主动换配置后只重跑总结，不重新下载或识别 |
| Worker 处理中重启 | 任务可恢复或进入明确可重试状态，无永久卡死 |
| 取消、权限错误、超限输入 | 状态与错误信息明确，临时资源可清理 |
| 模型返回格式错误 | 校验失败或有限次修复，不写入伪成功结果 |
| Docker 部署 | 容器内 yt-dlp、FFmpeg、FFprobe 可执行；重建后业务数据仍在 |

性能目标、费用预算、质量量化标准和测试样本需由 D06/D09 确定；当前没有真实视频测试结果。

## 12. 待确认决策（TBD）

已确认项目定位、核心技术栈、ASR 服务范围、LLM 多协议、首版纯文本、详略可配置、自定义 Prompt、PVE、已有数据库、本地存储、直连、每日 1–5 视频。以下保留未决细节，P0 优先确认，P1 可采用建议默认。

| ID | 优先级 | 剩余决策 | 建议默认 |
|---|---|---|---|
| D01 | P1 | 认证与访问范围 | 单账号；局域网/反代，公网 HTTPS + 认证 |
| D02 | P1 | 本地上传 | 单视频提交、多 P 选择及合集处理已确认（§3.1）；本地文件上传留到后续，首版仅支持 YouTube、Bilibili 链接 |
| D03 | P0 | 字幕优先级、语言及识别质量 | 已确认原声字幕优先级、时间戳降级和覆盖率处理（§3.2）；首版不额外下载音频检查空白，排除翻译字幕和无可用语音的处理见 §3.2 |
| D04 | P0 | 百炼地域、OSS Bucket/地域、OpenAI 具体模型 | 默认 ASR 由用户在管理台指定；地域、模型与 OSS 配置待确认 |
| D05 | P0 | 首批 LLM 服务商及实际模型 | Chat Completions、Responses、Anthropic、Gemini 四种协议已确认纳入首版 |
| D06 | P0 | 质量样本、现有 Prompt、时间戳精度要求 | 常规总结输出中文，无语言选择器已确认；建议 standard 约 30%；真实证据优先 |
| D07 | P1 | 内置模板数量 | 已确认三种内置模板，默认通用知识，支持自定义 |
| D09 | P1 | 最大时长、预算、并发 | 180 分钟、2 并发；按实际费用调整 |
| D10 | P1 | PVE VM/CT、资源规格及目录 | Debian VM + Docker、本地 SSD |
| D11 | P1 | 平台 Cookies | 已确认按平台在系统设置管理个人登录凭据，详见 §3.1 |
| D12 | P1 | 本地和 OSS 文件保留期限 | 音频 7 天、OSS 成功删除/3 天兜底 |
| D13 | P1 | UI 组件库及播放器 | 桌面优先、响应式，原站跳转兜底 |
| D14 | P1 | 搜索、标签、收藏范围 | 首版按标题和作者搜索并按平台筛选；跨视频转录全文搜索留到后续。首版不设标签搜索、标签维护或收藏 |
| D15 | P1 | Go 框架、依赖版本 | Chi、pgx、sqlc、Goose 建议；实施时锁定 |

### 12.1 建议补充的验收样本

提供 3–5 个实际视频 URL：至少一条 YouTube 知识视频、一条 Bilibili 技术视频、一条约一小时的直播录播；如常见 PPT/代码或无语音场景，再补相应样本。最好同时提供一个理想总结或既有提示词，并标注哪些信息绝对不能丢失。仅记录链接和需求，不将登录凭证写入文档。

## 13. 变更记录

| 版本 | 变更 |
|---|---|
| V0.1.0 | 固化初始方案：需求、架构、流水线、总结结构、后台、任务、数据模型、Docker、开发阶段；补充待决策编号、验收草案及安全边界。 |

| V0.2.0 | 确认个人自用、Go/React/PostgreSQL/River、PVE、已有数据库及本地文件、直连、每日 1–5 视频；新增双 ASR、OSS 中转、多协议 LLM、自定义 Prompt 与详略控制；首版明确排除视觉；更新任务、数据模型、部署、安全及验收。 |

| V0.2.1 | 确认保留管理后台及视频详情页布局，新增独立 UI 设计规范引用；核心技术架构不变。 |

## 14. 外部接口参考与验证状态

2026-12-03 查阅官方资料：
- Qwen 录音文件识别：https://help.aliyun.com/zh/model-studio/recording-file-recognition-qwen
- Qwen HTTP API：https://help.aliyun.com/zh/model-studio/qwen-asr-api-reference
- ASR 模型限制：https://help.aliyun.com/en/model-studio/asr-model/
- OpenAI 文件转录：https://developers.openai.com/api/docs/guides/speech-to-text
- OpenAI 转录接口：https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions/methods/create/

本版本仅完成设计文档更新与公开接口核对，未运行真实 ASR、OSS 签名访问、LLM、Docker 或 PVE 集成测试。签名有效期、生命周期、默认模型、详略比例、并发与资源配置属于 Proposed；不得视为用户明确确认或已验证能力。下一步优先验证两条 ASR 路径及真实时间戳能力，再拆分 API、数据库、Prompt/Schema 和开发任务。
