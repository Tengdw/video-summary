import { useState } from "react";
import type { FormEvent } from "react";
import type { Template } from "../model";
import { Modal, PageHeader, Section, useStored } from "./shared";
import type { Notify } from "./shared";

export interface TemplatesProps {
  readonly templates: Template[];
  readonly setTemplates: (templates: Template[]) => void;
  readonly notify: Notify;
}
const descriptions: Record<string, string> = {
  通用知识: "适用于科普、访谈、演讲等常规视频内容的结构化提炼。",
  技术教程: "适用于编程教学、架构解析与实操演示，保留步骤、代码与命令。",
  直播录播: "适用于长时直播回放、问答与会议纪要，按话题和时间轴整理。",
};
export default function Templates({
  templates,
  setTemplates,
  notify,
}: TemplatesProps) {
  const [selectedName, setSelectedName] = useState(templates[0]?.name || "");
  const [tab, setTab] = useState("提示词");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const [historical, setHistorical] = useState<Template | null>(null);
  const [history, saveHistory] = useStored<Record<string, Template[]>>(
    "vk-management-template-history-v1",
    {},
  );
  const selected =
    templates.find((template) => template.name === selectedName) ||
    templates[0];
  const displayed = historical?.name === selected?.name ? historical : selected;
  function select(template: Template) {
    setSelectedName(template.name);
    setEditing(false);
    setHistorical(null);
    setTab("提示词");
  }
  function savePrompt(prompt: string) {
    if (!selected || !prompt.trim()) return;
    const next = {
      ...selected,
      prompt: prompt.trim(),
      version: selected.version + 1,
    };
    const versions = history[selected.name] || [];
    const saved = saveHistory({
      ...history,
      [selected.name]: [
        ...versions.filter((version) => version.version !== selected.version),
        selected,
      ],
    });
    setTemplates(
      templates.map((template) =>
        template.name === selected.name ? next : template,
      ),
    );
    setHistorical(null);
    setEditing(false);
    notify(
      saved
        ? `已保存 ${next.name} v${next.version}，后续新任务使用此版本`
        : "新版本已更新，浏览器存储不可用，版本记录未能持久保存",
    );
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        editing ? draft : displayed?.prompt || "",
      );
      notify("提示词已复制");
    } catch {
      notify("复制失败，请在提示词区域选中文本后复制");
    }
  }
  const versions = selected
    ? [
        selected,
        ...(history[selected.name] || []).filter(
          (version) => version.version !== selected.version,
        ),
      ].sort((a, b) => b.version - a.version)
    : [];
  return (
    <>
      <PageHeader
        title="总结模板"
        description="独立管理模板与详略。列表中的默认模板用于新视频，历史总结保持原有内容。"
      >
        <button
          className="btn primary"
          type="button"
          onClick={() => setCreating(true)}
        >
          ＋ 新增模板
        </button>
      </PageHeader>
      <div className="mgmt-template-layout">
        <Section
          title={`模板列表（${templates.length}）`}
          className="mgmt-template-list"
        >
          {templates.map((template, index) => (
            <button
              className={`mgmt-template-item ${selected?.name === template.name ? "mgmt-selected" : ""}`}
              type="button"
              key={template.name}
              onClick={() => select(template)}
              aria-pressed={selected?.name === template.name}
            >
              <div>
                <strong>{template.name}</strong>
                <span>
                  {index === 0 && (
                    <span className="badge mgmt-status">默认</span>
                  )}{" "}
                  <small>v{template.version}</small>
                </span>
              </div>
              <p>
                {descriptions[template.name] ||
                  "自定义总结提示词，适用于你的专属提取场景。"}
              </p>
            </button>
          ))}
          {templates.length === 0 && (
            <div className="mgmt-empty">还没有模板，新增一个开始使用。</div>
          )}
        </Section>
        {selected && displayed ? (
          <Section
            title={selected.name}
            className="mgmt-template-editor"
            actions={
              <>
                <span className="badge">v{displayed.version}</span>
                <button className="btn" type="button" onClick={copy}>
                  复制
                </button>
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    setDraft(displayed.prompt);
                    setEditing(true);
                    setTab("提示词");
                  }}
                >
                  编辑
                </button>
                <button
                  className="btn primary"
                  type="button"
                  disabled={
                    !editing ||
                    !draft.trim() ||
                    draft.trim() === selected.prompt
                  }
                  onClick={() => savePrompt(draft)}
                >
                  保存为新版本
                </button>
              </>
            }
          >
            <div className="mgmt-tabs" role="tablist" aria-label="模板内容">
              {["提示词", "效果预览", "版本记录"].map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  id={`mgmt-tab-${name}`}
                  aria-controls="mgmt-template-content"
                  aria-selected={tab === name}
                  onClick={() => setTab(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            <div
              className="mgmt-template-content"
              id="mgmt-template-content"
              role="tabpanel"
              aria-labelledby={`mgmt-tab-${tab}`}
            >
              {tab === "提示词" && (
                <>
                  <div className="mgmt-prompt-heading">
                    <strong>System Prompt</strong>
                    <span className="muted">
                      支持变量：<code>{"{{transcript}}"}</code>{" "}
                      <code>{"{{duration}}"}</code>
                    </span>
                    <span className="muted">
                      {editing
                        ? "编辑模式"
                        : historical
                          ? "历史版本 · 只读"
                          : "只读模式"}
                    </span>
                  </div>
                  <textarea
                    className="mgmt-prompt"
                    aria-label="模板提示词"
                    readOnly={!editing}
                    value={editing ? draft : displayed.prompt}
                    onChange={(event) => setDraft(event.target.value)}
                    spellCheck={false}
                  />
                  <div className="mgmt-editor-footer">
                    <div className="mgmt-actions">
                      {editing && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setEditing(false)}
                        >
                          取消编辑
                        </button>
                      )}
                      {historical && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setHistorical(null);
                            setEditing(false);
                          }}
                        >
                          回到当前版本
                        </button>
                      )}
                    </div>
                    <button
                      className="mgmt-text-btn"
                      type="button"
                      disabled={templates[0]?.name === selected.name}
                      onClick={() => {
                        setTemplates([
                          selected,
                          ...templates.filter(
                            (template) => template.name !== selected.name,
                          ),
                        ]);
                        notify(`已将 ${selected.name} 设为默认模板`);
                      }}
                    >
                      {templates[0]?.name === selected.name
                        ? "✓ 当前默认模板"
                        : "设为默认模板"}
                    </button>
                  </div>
                </>
              )}
              {tab === "效果预览" && (
                <div className="mgmt-preview">
                  <p className="mgmt-notice">
                    示意预览 · 不调用模型，实际内容以任务生成结果为准。
                  </p>
                  <h3>{selected.name} · 输出示例</h3>
                  <h4>内容概述</h4>
                  <p>提炼视频的核心主题，保留可核对的观点、步骤与结论。</p>
                  <h4>
                    {selected.name === "技术教程"
                      ? "核心步骤与代码"
                      : selected.name === "直播录播"
                        ? "话题与问答"
                        : "核心观点"}
                  </h4>
                  <p>
                    <span className="badge">02:14</span>{" "}
                    将关键信息整理为结构化段落，并保留与原始转录的引用关系。
                  </p>
                  <h4>当前提示词</h4>
                  <pre>{editing ? draft : displayed.prompt}</pre>
                </div>
              )}
              {tab === "版本记录" && (
                <div>
                  {versions.map((version) => (
                    <div className="mgmt-history-row" key={version.version}>
                      <div>
                        <strong>v{version.version}</strong>
                        {version.version === selected.version && (
                          <span className="badge mgmt-status">当前版本</span>
                        )}
                        <p className="muted">
                          {version.prompt.slice(0, 90)}
                          {version.prompt.length > 90 ? "…" : ""}
                        </p>
                      </div>
                      <div className="mgmt-actions">
                        <button
                          className="mgmt-text-btn"
                          type="button"
                          onClick={() => {
                            setHistorical(
                              version.version === selected.version
                                ? null
                                : version,
                            );
                            setEditing(false);
                            setTab("提示词");
                          }}
                        >
                          查看
                        </button>
                        {version.version !== selected.version && (
                          <button
                            className="btn"
                            type="button"
                            onClick={() => savePrompt(version.prompt)}
                          >
                            恢复为新版本
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Section>
        ) : (
          <div className="panel mgmt-empty">
            选择或新增模板，配置总结提示词。
          </div>
        )}
      </div>
      {creating && (
        <CreateTemplate
          names={templates.map((template) => template.name)}
          onClose={() => setCreating(false)}
          onSave={(template) => {
            setTemplates([...templates, template]);
            setSelectedName(template.name);
            setHistorical(null);
            setEditing(false);
            setTab("提示词");
            setCreating(false);
            notify("模板已创建，可在添加视频时选择");
          }}
        />
      )}
    </>
  );
}

export interface CreateTemplateProps {
  readonly names: string[];
  readonly onClose: () => void;
  readonly onSave: (template: Template) => void;
}
function CreateTemplate({ names, onClose, onSave }: CreateTemplateProps) {
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState(
    "请根据以下视频转录生成中文总结，保留核心观点和可核对的引用。\n\n总时长：{{duration}}\n\n转录内容：\n{{transcript}}",
  );
  const duplicate = names.includes(name.trim());
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim() && prompt.trim() && !duplicate)
      onSave({ name: name.trim(), prompt: prompt.trim(), version: 1 });
  }
  return (
    <Modal title="新增总结模板" onClose={onClose}>
      <form className="mgmt-form" onSubmit={submit}>
        <label>
          模板名称
          <input
            autoFocus
            required
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="例如：论文精读"
          />
        </label>
        {duplicate && (
          <p className="mgmt-error" role="alert">
            模板名称已存在，请使用其他名称。
          </p>
        )}
        <label>
          提示词
          <textarea
            rows={9}
            required
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
        </label>
        <div className="mgmt-modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            type="submit"
            className="btn primary"
            disabled={duplicate || !name.trim() || !prompt.trim()}
          >
            创建模板
          </button>
        </div>
      </form>
    </Modal>
  );
}
