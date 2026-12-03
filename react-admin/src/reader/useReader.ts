import { useEffect, useState } from "react";
import type { Video } from "../model";
import { readingContent, transcriptBody, versionBody } from "./content";

export type ReaderTab = "summary" | "timeline" | "transcript" | "glossary";
function requestedTab(): ReaderTab {
  const value = new URLSearchParams(
    window.location.hash.split("?")[1] ?? "",
  ).get("tab");
  return value === "timeline" || value === "transcript" || value === "glossary"
    ? value
    : "summary";
}
export function useReader(video: Video) {
  const [selectedId, setSelectedId] = useState<number | null>(
    () => video.versions.at(-1)?.id ?? null,
  );
  const [tab, setTab] = useState<ReaderTab>(requestedTab);
  const [position, setPosition] = useState(
    video.id === "mvcc" ? Math.min(532, video.duration) : 0,
  );
  const [playing, setPlaying] = useState(false);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const version =
    video.versions.find((v) => v.id === selectedId) ?? video.versions.at(-1);
  const content = readingContent(video.id, video.title);
  const hasTranscript =
    video.versions.length > 0 || Boolean(video.hasTranscript);
  const transcript = hasTranscript ? content.transcript : [];
  const body = version ? versionBody(content, version) : "";
  const filtered = transcript.filter((p) =>
    p.text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );

  useEffect(() => {
    const syncTab = () => setTab(requestedTab());
    window.addEventListener("hashchange", syncTab);
    return () => window.removeEventListener("hashchange", syncTab);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(
      () => setPosition((current) => Math.min(video.duration, current + 1)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [playing, video.duration]);
  useEffect(() => {
    if (position >= video.duration) setPlaying(false);
  }, [position, video.duration]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 4500);
    return () => window.clearTimeout(timer);
  }, [message]);

  function seek(seconds: number) {
    setPosition(Math.max(0, Math.min(video.duration, seconds)));
    setMessage("已定位模拟播放器；可在原站核对对应内容。");
  }
  function download() {
    if (!version) return;
    const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `${video.title.replace(/[\\/:*?"<>|]/g, "_")}-v${version.id}.md`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    setMessage(`已导出版本 v${version.id} 的正文`);
  }
  async function copyTranscript() {
    try {
      await navigator.clipboard.writeText(transcriptBody(transcript));
      setMessage("已复制当前版本的完整转录");
    } catch {
      setMessage("复制未成功，请选择下方转录文字并手动复制。");
    }
  }
  return {
    version,
    content,
    body,
    tab,
    setTab,
    position,
    playing,
    setPlaying,
    seek,
    query,
    setQuery,
    message,
    setMessage,
    filtered,
    transcript,
    hasTranscript,
    setSelectedId,
    download,
    copyTranscript,
  };
}
