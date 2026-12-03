import { useState } from "react";
import { Modal, PageHeader, Section } from "./shared";
import type { Notify } from "./shared";

export interface StorageState {
  sizes: number[];
  cleaned: string[];
}
export const initialStorage: StorageState = {
  sizes: [14.2, 3.6, 0.62],
  cleaned: ["8921"],
};
const categories = [
  { name: "原始视频文件", retention: "30 天" },
  { name: "临时音频与转录缓存", retention: "7 天" },
  { name: "缩略图与导出文件", retention: "永久保留" },
];
const objects = [
  { id: "8921", title: "PostgreSQL 事务与 MVCC 原理", status: "已清理" },
  { id: "8924", title: "AI Agent 架构设计与实践", status: "待清理" },
  { id: "8918", title: "技术分享直播录播", status: "清理失败" },
];
export interface StorageProps {
  readonly state: StorageState;
  readonly save: (state: StorageState) => boolean;
  readonly notify: Notify;
}
export default function Storage({ state, save, notify }: StorageProps) {
  const [confirm, setConfirm] = useState<number | null>(null);
  const used = state.sizes.reduce((sum, size) => sum + size, 0);
  function clean() {
    if (confirm === null) return;
    const size = state.sizes[confirm];
    const saved = save({
      ...state,
      sizes: state.sizes.map((value, index) => (index === confirm ? 0 : value)),
    });
    if (saved) {
      notify(`模拟清理完成，已释放 ${size.toFixed(2)} GB`);
      setConfirm(null);
    } else notify("浏览器存储不可用，未能保存清理结果");
  }
  function retry(id: string) {
    const saved = save({
      ...state,
      cleaned: [...new Set([...state.cleaned, id])],
    });
    notify(
      saved
        ? "模拟 OSS 临时对象已清理，状态已保存"
        : "浏览器存储不可用，未能保存清理结果",
    );
  }
  return (
    <>
      <PageHeader
        title="存储管理"
        description="管理本地文件保留与临时音频对象。以下为模拟数据，清理不会删除真实文件。"
      />
      <Section
        title="本地存储空间"
        actions={
          <button
            type="button"
            className="btn primary"
            disabled={state.sizes[1] === 0}
            onClick={() => setConfirm(1)}
          >
            立即清理全部缓存
          </button>
        }
      >
        <div className="mgmt-storage-meter">
          <div>
            <span className="muted">
              已占用 <strong>{used.toFixed(2)} GB</strong> / 100 GB
            </span>
            <a href="#/settings">调整保留策略 →</a>
          </div>
          <progress max={100} value={used} aria-label="本地存储占用" />
        </div>
        <div className="mgmt-table-scroll">
          <table className="mgmt-table">
            <thead>
              <tr>
                <th scope="col">文件分类</th>
                <th scope="col">当前占用空间</th>
                <th scope="col">保留周期</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category, index) => (
                <tr key={category.name}>
                  <td>{category.name}</td>
                  <td className="mgmt-mono">
                    {state.sizes[index] > 0 && state.sizes[index] < 1
                      ? `${Math.round(state.sizes[index] * 1000)} MB`
                      : `${state.sizes[index].toFixed(1)} GB`}
                  </td>
                  <td className="muted">{category.retention}</td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      disabled={state.sizes[index] === 0}
                      onClick={() => setConfirm(index)}
                    >
                      {state.sizes[index] === 0 ? "已清理" : "手动清理"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="私有 OSS 临时音频对象">
        <div className="mgmt-table-scroll">
          <table className="mgmt-table">
            <thead>
              <tr>
                <th scope="col">任务</th>
                <th scope="col">目标</th>
                <th scope="col">清理状态</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              {objects.map((object) => {
                const status = state.cleaned.includes(object.id)
                  ? "已清理"
                  : object.status;
                return (
                  <tr key={object.id}>
                    <td>{object.title}</td>
                    <td>
                      <span className="mgmt-oss-path">
                        oss://vk-temp-audio/task_{object.id}/audio.mp3
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          status === "已清理"
                            ? "mgmt-success"
                            : status === "清理失败"
                              ? "mgmt-error"
                              : "mgmt-warning"
                        }
                      >
                        ● {status}
                      </span>
                    </td>
                    <td>
                      {status === "已清理" ? (
                        <span className="muted">—</span>
                      ) : (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => retry(object.id)}
                        >
                          {status === "清理失败" ? "重试" : "清理"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
      {confirm !== null && (
        <Modal title="确认模拟清理" onClose={() => setConfirm(null)}>
          <div className="mgmt-confirm-body">
            <p>
              清理「{categories[confirm].name}」将释放{" "}
              {state.sizes[confirm].toFixed(2)} GB 模拟空间。
            </p>
            <p className="muted">
              只更新演示空间统计，视频库中的记录、转录与总结版本均会保留。
            </p>
            <div className="mgmt-modal-actions">
              <button
                type="button"
                className="btn"
                onClick={() => setConfirm(null)}
              >
                取消
              </button>
              <button type="button" className="btn primary" onClick={clean}>
                确认清理
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
