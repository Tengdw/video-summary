import { useState } from "react";
import { durationText, PageHeader, Section, Stat } from "./shared";

export interface UsageProps {
  readonly unused?: never;
}
const usageRows = [
  {
    name: "Whisper Large-v3",
    kind: "ASR",
    seconds: 67320,
    input: 0,
    output: 0,
    cost: null,
  },
  {
    name: "Claude 3.5 Sonnet",
    kind: "LLM",
    seconds: 0,
    input: 1420500,
    output: 386200,
    cost: 9.85,
  },
  {
    name: "GPT-4o",
    kind: "LLM",
    seconds: 0,
    input: 680000,
    output: 145000,
    cost: 3.88,
  },
  {
    name: "DeepSeek-V3",
    kind: "LLM",
    seconds: 0,
    input: 920400,
    output: 210800,
    cost: null,
  },
  {
    name: "Qwen2.5-72B（本地）",
    kind: "LLM",
    seconds: 0,
    input: 512000,
    output: 118400,
    cost: null,
  },
];
const number = (value: number) => value.toLocaleString("zh-CN");
const date = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;

export default function Usage(_: UsageProps) {
  const [range, setRange] = useState("近 30 天");
  const today = new Date();
  const first = new Date(today);
  if (range === "本月") first.setDate(1);
  else first.setDate(first.getDate() - (range === "近 7 天" ? 6 : 29));
  const scale =
    range === "近 7 天" ? 0.24 : range === "本月" ? today.getDate() / 30 : 1;
  const rows = usageRows.map((row) => ({
    ...row,
    seconds: Math.round(row.seconds * scale),
    input: Math.round(row.input * scale),
    output: Math.round(row.output * scale),
    cost: row.cost === null ? null : Math.round(row.cost * scale * 100) / 100,
  }));
  const totals = rows.reduce(
    (sum, row) => ({
      seconds: sum.seconds + row.seconds,
      input: sum.input + row.input,
      output: sum.output + row.output,
      cost: sum.cost + (row.cost || 0),
    }),
    { seconds: 0, input: 0, output: 0, cost: 0 },
  );
  return (
    <>
      <PageHeader title="用量统计">
        <div className="mgmt-segment" aria-label="统计范围">
          {["近 7 天", "近 30 天", "本月"].map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={range === value}
              onClick={() => setRange(value)}
            >
              {value}
            </button>
          ))}
        </div>
        <span className="mgmt-date-range">
          {date(first)} 至 {date(today)}
        </span>
      </PageHeader>
      <p className="muted mgmt-footnote">
        以下为演示用量，切换日期范围可查看模拟统计；尚未连接实际计费数据。
      </p>
      <div className="mgmt-stats">
        <Stat
          label="累计识别时长"
          value={durationText(totals.seconds)}
          symbol="≋"
        />
        <Stat label="输入 Token" value={number(totals.input)} symbol="↦" />
        <Stat label="输出 Token" value={number(totals.output)} symbol="↗" />
        <Stat
          label="已知费用合计"
          value={`$${totals.cost.toFixed(2)}`}
          note="部分模型费用未知"
          symbol="$"
        />
      </div>
      <Section title="按模型用量明细">
        <div className="mgmt-table-scroll">
          <table className="mgmt-table mgmt-usage-table">
            <thead>
              <tr>
                <th scope="col">模型</th>
                <th scope="col">类型</th>
                <th scope="col">识别时长</th>
                <th scope="col">输入 Token</th>
                <th scope="col">输出 Token</th>
                <th scope="col">可用费用</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name}>
                  <td>{row.name}</td>
                  <td>
                    <span
                      className={`badge ${row.kind === "ASR" ? "mgmt-status" : "mgmt-status-neutral"}`}
                    >
                      {row.kind}
                    </span>
                  </td>
                  <td>{row.seconds ? durationText(row.seconds) : "—"}</td>
                  <td>{row.input ? number(row.input) : "—"}</td>
                  <td>{row.output ? number(row.output) : "—"}</td>
                  <td>{row.cost === null ? "—" : `$${row.cost.toFixed(2)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
