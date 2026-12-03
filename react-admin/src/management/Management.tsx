import { useEffect, useState } from "react";
import type { Provider, Template, Video } from "../model";
import Dashboard from "./Dashboard";
import Templates from "./Templates";
import Providers from "./Providers";
import Usage from "./Usage";
import Storage, { initialStorage } from "./Storage";
import Settings from "./Settings";
import { useStored } from "./shared";
import "./management.css";

export interface ManagementProps {
  readonly page: string;
  readonly videos: Video[];
  readonly providers: Provider[];
  readonly setProviders: (providers: Provider[]) => void;
  readonly templates: Template[];
  readonly setTemplates: (templates: Template[]) => void;
}

export default function Management({
  page,
  videos,
  providers,
  setProviders,
  templates,
  setTemplates,
}: ManagementProps) {
  const [message, setMessage] = useState("");
  const [storage, saveStorage] = useStored(
    "vk-management-storage-v1",
    initialStorage,
  );
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 4500);
    return () => window.clearTimeout(timer);
  }, [message]);
  const content =
    page === "templates" ? (
      <Templates
        templates={templates}
        setTemplates={setTemplates}
        notify={setMessage}
      />
    ) : page === "providers" ? (
      <Providers
        providers={providers}
        setProviders={setProviders}
        notify={setMessage}
      />
    ) : page === "usage" ? (
      <Usage />
    ) : page === "storage" ? (
      <Storage state={storage} save={saveStorage} notify={setMessage} />
    ) : page === "settings" ? (
      <Settings videos={videos} notify={setMessage} />
    ) : (
      <Dashboard
        videos={videos}
        providers={providers}
        storageGB={storage.sizes.reduce((sum, size) => sum + size, 0)}
      />
    );
  return (
    <div className="mgmt" key={page}>
      {content}
      {message && (
        <div className="mgmt-toast" role="status">
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="关闭提示"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
