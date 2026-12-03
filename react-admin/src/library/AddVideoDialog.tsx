import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Options, Provider, Template, Video } from "../model";
import LibraryDialog from "./LibraryDialog";
import {
  defaultOptions,
  formatDuration,
  isUsableProvider,
  normalizeVideoUrl,
  optionErrors,
  videoHref,
} from "./libraryLogic";

interface AddVideoDialogProps {
  readonly videos: Video[];
  readonly providers: Provider[];
  readonly templates: Template[];
  readonly onAdd: (url: string, options: Options, title: string) => void;
  readonly onClose: () => void;
}

export default function AddVideoDialog({
  videos,
  providers,
  templates,
  onAdd,
  onClose,
}: AddVideoDialogProps) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [part, setPart] = useState("");
  const [options, setOptions] = useState<Options>(() =>
    defaultOptions(providers, templates),
  );
  const [attempted, setAttempted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitted = useRef(false);
  const urlInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    urlInput.current?.focus();
  }, []);
  const parsed = normalizeVideoUrl(url);
  const needsPart =
    parsed.ok &&
    parsed.platform === "Bilibili" &&
    !parsed.short &&
    !parsed.part;
  const validPart =
    /^[1-9]\d*$/.test(part) && Number.isSafeInteger(Number(part));
  const canonicalUrl = parsed.ok
    ? `${parsed.url}${needsPart && validPart ? `?p=${Number(part)}` : ""}`
    : "";
  const existing =
    parsed.ok && !parsed.short && (!needsPart || validPart)
      ? videos.find((video) => {
          const candidate = normalizeVideoUrl(video.url);
          return (
            candidate.ok &&
            !candidate.short &&
            (candidate.platform !== "Bilibili" || candidate.part
              ? candidate.url
              : `${candidate.url}?p=1`) === canonicalUrl
          );
        })
      : undefined;
  const errors = optionErrors(options, providers, templates);
  const updateOption = (key: keyof Options, value: string) =>
    setOptions((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAttempted(true);
    setSubmitError("");
    if (
      submitted.current ||
      !parsed.ok ||
      parsed.short ||
      (needsPart && !validPart) ||
      errors.length ||
      existing
    )
      return;
    submitted.current = true;
    setSubmitting(true);
    try {
      onAdd(
        canonicalUrl,
        { ...options, prompt: options.prompt.trim() },
        title.trim() ||
          `${parsed.platform} · ${parsed.mediaId}${parsed.platform === "Bilibili" ? ` · P${parsed.part ?? Number(part)}` : ""}`,
      );
      onClose();
    } catch {
      submitted.current = false;
      setSubmitting(false);
      setSubmitError("添加失败，请稍后重试。");
    }
  };

  const providerField = (
    kind: Provider["kind"],
    key: "asr" | "model",
    label: string,
  ) => (
    <label className="library-field">
      <span>{label}</span>
      <select
        aria-label={label}
        value={options[key]}
        onChange={(event) => updateOption(key, event.target.value)}
      >
        <option value="">请选择{label}</option>
        {providers
          .filter((provider) => provider.kind === kind)
          .map((provider) => (
            <option
              key={provider.id}
              value={provider.id}
              disabled={!isUsableProvider(provider)}
            >
              {provider.name || "未命名配置"} · {provider.model || "未填写模型"}
              {!provider.enabled
                ? "（已停用）"
                : !isUsableProvider(provider)
                  ? "（配置不完整）"
                  : provider.isDefault
                    ? "（默认）"
                    : ""}
            </option>
          ))}
      </select>
    </label>
  );

  return (
    <LibraryDialog
      title="添加视频"
      titleId="library-add-title"
      onClose={onClose}
    >
      <form className="library-add-form" onSubmit={submit} noValidate>
        <div className="library-dialog-body">
          <label className="library-field" htmlFor="library-video-url">
            <span>视频链接</span>
          </label>
          <div className="library-url-input">
            <span aria-hidden="true">↗</span>
            <input
              ref={urlInput}
              autoFocus
              id="library-video-url"
              inputMode="url"
              autoComplete="off"
              value={url}
              placeholder="粘贴 YouTube 或 Bilibili 视频链接…"
              aria-describedby="library-url-help"
              aria-invalid={Boolean((url.trim() || attempted) && !parsed.ok)}
              onChange={(event) => {
                setUrl(event.target.value);
                setPart("");
                setSubmitError("");
              }}
            />
            {url && (
              <button
                type="button"
                className="library-icon-button"
                aria-label="清空链接"
                onClick={() => {
                  setUrl("");
                  setPart("");
                  urlInput.current?.focus();
                }}
              >
                ×
              </button>
            )}
          </div>
          <div id="library-url-help" aria-live="polite">
            {(url.trim() || attempted) && !parsed.ok && (
              <p className="library-error">{parsed.error}</p>
            )}
            {parsed.ok && (
              <div className="library-link-preview">
                <span
                  className={`library-platform library-platform--${parsed.platform.toLowerCase()}`}
                >
                  {parsed.platform}
                </span>
                <div>
                  <strong>
                    {existing?.title || `已识别${parsed.platform}链接`}
                  </strong>
                  <p>
                    {existing
                      ? formatDuration(existing.duration)
                      : parsed.short
                        ? "短链接需要展开后才能确定视频与分 P。"
                        : parsed.mediaId}
                  </p>
                </div>
              </div>
            )}
            {parsed.ok && parsed.short && (
              <p className="library-error">
                请先在原站打开此短链接，再粘贴地址栏中的完整 /video/
                链接，以确认视频与分 P。
              </p>
            )}
          </div>
          {needsPart && (
            <label className="library-field">
              <span>选择分 P</span>
              <input
                type="number"
                min="1"
                step="1"
                value={part}
                placeholder="输入分 P 编号，单 P 视频填 1"
                onChange={(event) => setPart(event.target.value)}
                aria-invalid={attempted && !validPart}
              />
              <small className="muted">
                链接未指定分 P，请核对原站后选择本次要处理的一 P。
              </small>
              {attempted && !validPart && (
                <small className="library-error">
                  请填写有效的正整数分 P 编号。
                </small>
              )}
            </label>
          )}
          {existing && (
            <div className="library-notice" role="status">
              此视频已在视频库中。
              <a href={videoHref(existing)} onClick={onClose}>
                {existing.versions.length || existing.status === "已完成"
                  ? "查看已有总结"
                  : "查看任务与恢复入口"}{" "}
                →
              </a>
            </div>
          )}
          {parsed.ok && !parsed.short && !existing && (
            <p className="library-url-note muted">
              仅处理当前视频{parsed.platform === "Bilibili" ? "及所选分 P" : ""}
              ，忽略播放列表和播放位置参数。
            </p>
          )}
          <label className="library-field">
            <span>
              视频标题 <small className="muted">（可选）</small>
            </span>
            <input
              value={title}
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="为视频添加便于查找的标题"
            />
          </label>
          {errors.length > 0 && (
            <div className="library-validation" role="alert">
              <strong>开始前请完善配置</strong>
              <ul>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
              <a href="#/providers" onClick={onClose}>
                前往模型配置 →
              </a>
              {!templates.length && (
                <>
                  {" "}
                  ·{" "}
                  <a href="#/templates" onClick={onClose}>
                    前往总结模板 →
                  </a>
                </>
              )}
            </div>
          )}
          <details className="library-advanced">
            <summary>高级配置</summary>
            <div className="library-advanced-body">
              <fieldset className="library-strategy">
                <legend>转录方式</legend>
                <div className="library-segments">
                  {["字幕优先", "仅字幕", "直接 ASR"].map((strategy) => (
                    <button
                      key={strategy}
                      type="button"
                      aria-pressed={options.strategy === strategy}
                      className={
                        options.strategy === strategy ? "is-active" : ""
                      }
                      onClick={() => updateOption("strategy", strategy)}
                    >
                      {strategy}
                    </button>
                  ))}
                </div>
                <p className="muted">
                  {options.strategy === "字幕优先"
                    ? "优先原声人工字幕，其次自动字幕，不可用时使用 ASR。"
                    : options.strategy === "仅字幕"
                      ? "仅使用原声字幕；无字幕时由你决定改用 ASR 或取消。"
                      : "跳过字幕，直接使用所选 ASR 配置识别音频。"}
                  三种方式均需有效的 ASR 和总结配置。
                </p>
              </fieldset>
              <div className="library-form-grid">
                {providerField("ASR", "asr", "ASR 模型")}
                {providerField("LLM", "model", "总结模型")}
                <label className="library-field">
                  <span>总结模板</span>
                  <select
                    value={options.template}
                    onChange={(event) =>
                      updateOption("template", event.target.value)
                    }
                  >
                    <option value="">请选择总结模板</option>
                    {templates.map((template) => (
                      <option key={template.name} value={template.name}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="library-field">
                  <span>详略程度</span>
                  <select
                    value={options.detail}
                    onChange={(event) =>
                      updateOption("detail", event.target.value)
                    }
                  >
                    {["简洁", "标准", "详细", "自定义"].map((detail) => (
                      <option key={detail}>{detail}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="library-field">
                <span>本次补充要求</span>
                <textarea
                  rows={3}
                  value={options.prompt}
                  onChange={(event) =>
                    updateOption("prompt", event.target.value)
                  }
                  placeholder="输入本视频的关注重点、输出格式或语言要求…"
                />
                <small className="muted">
                  只用于本次总结；明确的语言或格式要求优先于模板。
                </small>
              </label>
            </div>
          </details>
          {submitError && (
            <p className="library-error" role="alert">
              {submitError}
            </p>
          )}
        </div>
        <footer className="library-dialog-footer">
          <button className="btn" type="button" onClick={onClose}>
            取消
          </button>
          <button
            className="btn primary"
            type="submit"
            disabled={
              submitting ||
              Boolean(existing) ||
              errors.length > 0 ||
              (parsed.ok && parsed.short)
            }
          >
            {submitting ? "正在添加…" : "开始处理"}
          </button>
        </footer>
      </form>
    </LibraryDialog>
  );
}
