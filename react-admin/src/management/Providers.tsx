import { newRecordId } from "../model";
import { useState } from "react";
import type { FormEvent } from "react";
import type { Provider } from "../model";
import { Modal, PageHeader, Section, Toggle } from "./shared";
import type { Notify } from "./shared";

export interface ProvidersProps {
  readonly providers: Provider[];
  readonly setProviders: (providers: Provider[]) => void;
  readonly notify: Notify;
}
const protocols = {
  ASR: ["OpenAI STT", "OpenAI STT 兼容", "Qwen-ASR"],
  LLM: [
    "Chat Completions",
    "Responses",
    "Anthropic Messages",
    "Gemini GenerateContent",
  ],
};

// Keep defaults independent for ASR and LLM, and never leave a disabled default.
export function replaceProvider(
  providers: Provider[],
  next: Provider,
): Provider[] {
  const result = providers.some((provider) => provider.id === next.id)
    ? providers.map((provider) =>
        provider.id === next.id
          ? { ...next, isDefault: next.enabled && next.isDefault }
          : provider,
      )
    : [...providers, { ...next, isDefault: next.enabled && next.isDefault }];
  const group = result.filter(
    (provider) => provider.kind === next.kind && provider.enabled,
  );
  const selected =
    next.enabled && next.isDefault
      ? next.id
      : group.find((provider) => provider.isDefault)?.id || group[0]?.id;
  return result.map((provider) =>
    provider.kind === next.kind
      ? { ...provider, isDefault: provider.enabled && provider.id === selected }
      : provider,
  );
}

export default function Providers({
  providers,
  setProviders,
  notify,
}: ProvidersProps) {
  const [editing, setEditing] = useState<Provider | null>(null);
  const [testResults, setTestResults] = useState<Record<string, string>>({});
  function add(kind: Provider["kind"]) {
    setEditing({
      id: `provider-${newRecordId()}`,
      name: "",
      kind,
      protocol: protocols[kind][0],
      model: "",
      enabled: true,
      isDefault: !providers.some(
        (provider) => provider.kind === kind && provider.enabled,
      ),
    });
  }
  function update(next: Provider) {
    setProviders(replaceProvider(providers, next));
    setTestResults((current) => {
      const result = { ...current };
      delete result[next.id];
      return result;
    });
  }
  function test(provider: Provider) {
    const result = !provider.enabled
      ? "配置已停用，请先启用。"
      : !provider.name.trim() ||
          !provider.model.trim() ||
          !provider.protocol.trim()
        ? "配置不完整，请填写名称、协议与模型。"
        : "本地校验通过 · 模拟连接成功";
    setTestResults((current) => ({ ...current, [provider.id]: result }));
    notify(`${provider.name}：${result}`);
  }
  return (
    <>
      <PageHeader
        title="模型配置"
        description="管理具名配置，分别为语音识别与总结指定默认项。修改只影响之后提交的任务。"
      />
      {(["ASR", "LLM"] as const).map((kind) => (
        <Section
          key={kind}
          title={kind === "ASR" ? "ASR 语音识别模型" : "总结模型（LLM）"}
          actions={
            <button
              className="btn primary"
              type="button"
              onClick={() => add(kind)}
            >
              ＋ 新增{kind === "ASR" ? " ASR " : "总结"}配置
            </button>
          }
        >
          <div className="mgmt-table-scroll">
            <table className="mgmt-table mgmt-provider-table">
              <thead>
                <tr>
                  <th scope="col">配置名称</th>
                  <th scope="col">协议 / 接入方式</th>
                  <th scope="col">模型</th>
                  <th scope="col">状态 / 默认</th>
                  <th scope="col">启用</th>
                  <th scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                {providers
                  .filter((provider) => provider.kind === kind)
                  .map((provider) => (
                    <tr
                      key={provider.id}
                      className={!provider.enabled ? "mgmt-disabled-row" : ""}
                    >
                      <td>
                        <strong>{provider.name}</strong>
                        {testResults[provider.id] && (
                          <small className="mgmt-test-result">
                            {testResults[provider.id]}
                          </small>
                        )}
                      </td>
                      <td className="muted">{provider.protocol}</td>
                      <td>
                        <code>{provider.model}</code>
                      </td>
                      <td>
                        {provider.isDefault && provider.enabled ? (
                          <span className="badge mgmt-status">默认</span>
                        ) : (
                          <button
                            className="mgmt-text-btn"
                            type="button"
                            disabled={!provider.enabled}
                            onClick={() => {
                              update({ ...provider, isDefault: true });
                              notify(
                                `已将 ${provider.name} 设为默认${kind === "ASR" ? " ASR" : "总结"}配置`,
                              );
                            }}
                          >
                            设为默认
                          </button>
                        )}
                      </td>
                      <td>
                        <Toggle
                          checked={provider.enabled}
                          label={`启用 ${provider.name}`}
                          onChange={(enabled) =>
                            update({ ...provider, enabled })
                          }
                        />
                      </td>
                      <td>
                        <div className="mgmt-actions mgmt-nowrap">
                          <button
                            className="mgmt-text-btn"
                            type="button"
                            onClick={() => test(provider)}
                          >
                            测试连接
                          </button>
                          <button
                            className="mgmt-text-btn mgmt-subtle"
                            type="button"
                            onClick={() => setEditing(provider)}
                          >
                            编辑
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                {!providers.some((provider) => provider.kind === kind) && (
                  <tr>
                    <td colSpan={6} className="mgmt-empty">
                      还没有{kind === "ASR" ? "语音识别" : "总结模型"}
                      配置，请先新增。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Section>
      ))}
      <p className="muted mgmt-footnote">
        当前为交互演示，测试连接仅执行本地配置校验，不会调用外部模型服务。
      </p>
      {editing && (
        <ProviderEditor
          provider={editing}
          onClose={() => setEditing(null)}
          onSave={(next) => {
            update(next);
            setEditing(null);
            notify("模型配置已保存，新任务将使用更新后的配置");
          }}
        />
      )}
    </>
  );
}

export interface ProviderEditorProps {
  readonly provider: Provider;
  readonly onClose: () => void;
  readonly onSave: (provider: Provider) => void;
}
function ProviderEditor({ provider, onClose, onSave }: ProviderEditorProps) {
  const [draft, setDraft] = useState(provider);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({
      ...draft,
      name: draft.name.trim(),
      model: draft.model.trim(),
      isDefault: draft.enabled && draft.isDefault,
    });
  }
  const choices = protocols[draft.kind].includes(draft.protocol)
    ? protocols[draft.kind]
    : [draft.protocol, ...protocols[draft.kind]];
  return (
    <Modal
      title={`${draft.kind === "ASR" ? "ASR" : "总结模型"}配置`}
      onClose={onClose}
    >
      <form className="mgmt-form" onSubmit={submit}>
        <label>
          配置名称
          <input
            autoFocus
            required
            maxLength={100}
            value={draft.name}
            onChange={(event) =>
              setDraft({ ...draft, name: event.target.value })
            }
            placeholder="例如：OpenAI Whisper 云端"
          />
        </label>
        <label>
          协议 / 接入方式
          <select
            value={draft.protocol}
            onChange={(event) =>
              setDraft({ ...draft, protocol: event.target.value })
            }
          >
            {choices.map((protocol) => (
              <option key={protocol}>{protocol}</option>
            ))}
          </select>
        </label>
        <label>
          模型标识
          <input
            required
            maxLength={150}
            value={draft.model}
            onChange={(event) =>
              setDraft({ ...draft, model: event.target.value })
            }
            placeholder={draft.kind === "ASR" ? "whisper-1" : "gpt-4o"}
          />
        </label>
        <p className="muted">
          此演示保存配置名称、协议和模型；真实端点与凭据由后端接入时配置。
        </p>
        <div className="mgmt-setting-row">
          <span>启用此配置</span>
          <Toggle
            checked={draft.enabled}
            label="启用此配置"
            onChange={(enabled) =>
              setDraft({
                ...draft,
                enabled,
                isDefault: enabled && draft.isDefault,
              })
            }
          />
        </div>
        <label className="mgmt-checkbox">
          <input
            type="checkbox"
            checked={draft.isDefault}
            disabled={!draft.enabled}
            onChange={(event) =>
              setDraft({ ...draft, isDefault: event.target.checked })
            }
          />
          设为默认{draft.kind === "ASR" ? "语音识别" : "总结"}配置
        </label>
        <div className="mgmt-modal-actions">
          <button className="btn" type="button" onClick={onClose}>
            取消
          </button>
          <button
            className="btn primary"
            type="submit"
            disabled={!draft.name.trim() || !draft.model.trim()}
          >
            保存配置
          </button>
        </div>
      </form>
    </Modal>
  );
}
