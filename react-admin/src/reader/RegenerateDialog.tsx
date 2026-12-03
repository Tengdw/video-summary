import { useEffect, useId, useRef, useState } from "react";
import type { Options, Provider, Template, Version, Video } from "../model";

interface RegenerateDialogProps {
  readonly video: Video;
  readonly version?: Version;
  readonly providers: Provider[];
  readonly templates: Template[];
  readonly onClose: () => void;
  readonly onSubmit: (options: Options) => void;
}
export default function RegenerateDialog({
  video,
  version,
  providers,
  templates,
  onClose,
  onSubmit,
}: RegenerateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [options, setOptions] = useState<Options>(() => ({
    ...video.options,
    ...(version
      ? {
          model: version.model,
          template: version.template,
          detail: version.detail,
          prompt: version.prompt,
        }
      : {}),
  }));
  const [error, setError] = useState("");
  const models = providers.filter(
    (provider) =>
      provider.kind === "LLM" && provider.enabled && provider.model.trim(),
  );
  const validModel = models.some((provider) => provider.id === options.model);
  const validTemplate = templates.some(
    (template) => template.name === options.template,
  );
  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);
  function update<Key extends keyof Options>(key: Key, value: Options[Key]) {
    setOptions((current) => ({ ...current, [key]: value }));
    setError("");
  }
  return (
    <dialog
      ref={dialogRef}
      className="reader-dialog"
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose();
        }
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!validModel || !validTemplate) {
            setError("请选择可用的总结模型和模板。");
            return;
          }
          if (options.detail === "自定义" && !options.prompt.trim()) {
            setError("请在临时提示词中说明自定义详略要求。");
            return;
          }
          onSubmit(options);
        }}
      >
        <div className="reader-dialog-heading">
          <div>
            <h2 id={titleId}>重新总结</h2>
            <p>
              基于{version ? `版本 v${version.id}` : "已有"}
              的转录生成新版本，保留历史结果。
            </p>
          </div>
          <button
            type="button"
            className="reader-icon-button"
            aria-label="关闭重新总结"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="reader-form-grid">
          <label>
            总结模型
            <select
              value={validModel ? options.model : ""}
              onChange={(e) => update("model", e.target.value)}
              required
            >
              <option value="" disabled>
                请选择已启用的模型
              </option>
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} · {model.model}
                </option>
              ))}
            </select>
          </label>
          <label>
            总结模板
            <select
              value={validTemplate ? options.template : ""}
              onChange={(e) => update("template", e.target.value)}
              required
            >
              <option value="" disabled>
                请选择模板
              </option>
              {templates.map((template) => (
                <option key={template.name} value={template.name}>
                  {template.name} · v{template.version}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!validModel && (
          <p className="reader-warning" role="status">
            原总结模型不可用，请重新选择。
            <a href="#/providers" onClick={onClose}>
              管理模型配置 ↗
            </a>
          </p>
        )}
        {!templates.length && (
          <p className="reader-warning">
            尚无可用模板。
            <a href="#/templates" onClick={onClose}>
              管理总结模板 ↗
            </a>
          </p>
        )}
        <fieldset className="reader-detail-field">
          <legend>详略程度</legend>
          <div className="reader-detail-options">
            {["简洁", "标准", "详细", "自定义"].map((detail) => (
              <label
                key={detail}
                className={
                  options.detail === detail ? "reader-detail-selected" : ""
                }
              >
                <input
                  type="radio"
                  name={`${titleId}-detail`}
                  value={detail}
                  checked={options.detail === detail}
                  onChange={() => update("detail", detail)}
                />
                {detail}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="reader-prompt-label">
          临时提示词 <span className="muted">（可选）</span>
          <textarea
            rows={4}
            value={options.prompt}
            onChange={(e) => update("prompt", e.target.value)}
            placeholder="例如：保留关键操作步骤，用表格整理注意事项。也可以指定输出语言。"
          />
        </label>
        <p className="reader-dialog-note">
          复用现有转录，不重新下载或识别。原有转录策略和 ASR
          配置沿用该视频记录。
        </p>
        {error && (
          <p className="reader-warning" role="alert">
            {error}
          </p>
        )}
        <div className="reader-dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            type="submit"
            className="btn primary"
            disabled={!validModel || !validTemplate}
          >
            生成新版本
          </button>
        </div>
      </form>
    </dialog>
  );
}
