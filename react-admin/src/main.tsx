import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import Shell, { navGroups } from "./Shell";
import Library from "./library/Library";
import Reader from "./reader/Reader";
import Management from "./management/Management";
import Jobs from "./Jobs";
import { useWorkspace } from "./useWorkspace";
import "./style.css";

function App() {
  const [route, setRoute] = useState(location.hash);
  const [query, setQuery] = useState("");
  const store = useWorkspace();
  useEffect(() => {
    const change = () => {
      setRoute(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const [routePage = "videos", id] = route
    .replace(/^#\/?/, "")
    .split("?")[0]
    .split("/")
    .filter(Boolean);
  const page = routePage === "add" ? "videos" : routePage;
  const video = store.videos.find((v) => v.id === id);
  const pageName = navGroups
    .flatMap((g) => g.items)
    .find((item) => item.id === page)?.name;
  useEffect(() => {
    document.title =
      (page === "videos" && video ? video.title : (pageName ?? "页面不存在")) +
      " · Video Knowledge";
  }, [page, video, pageName]);
  let content;
  if (!pageName || (id && !video))
    content = (
      <section className="panel missing">
        <h1>未找到这条记录</h1>
        <a href="#/videos">返回视频库</a>
      </section>
    );
  else if (page === "videos" && video)
    content = (
      <Reader
        key={video.id}
        video={video}
        providers={store.providers}
        templates={store.templates}
        onRegenerate={store.restart}
      />
    );
  else if (page === "videos")
    content = (
      <Library
        key={routePage}
        videos={store.videos}
        providers={store.providers}
        templates={store.templates}
        query={query}
        setQuery={setQuery}
        onAdd={store.add}
        onDelete={store.remove}
        onRegenerate={(id) => store.restart(id)}
      />
    );
  else if (page === "jobs")
    content = (
      <Jobs
        videos={store.videos}
        selected={
          id ??
          (route.includes("?view=list")
            ? undefined
            : store.videos.find((item) => item.status === "失败")?.id)
        }
        providers={store.providers}
        onCancel={store.cancel}
        onRestart={(id, model) => {
          const v = store.videos.find((item) => item.id === id);
          if (v)
            store.restart(id, {
              ...v.options,
              model: model ?? v.options.model,
            });
        }}
      />
    );
  else
    content = (
      <Management
        page={page}
        videos={store.videos}
        providers={store.providers}
        setProviders={store.setProviders}
        templates={store.templates}
        setTemplates={store.setTemplates}
      />
    );
  return (
    <Shell
      page={page}
      reading={page === "videos" && !!video}
      onSearch={(term) => {
        setQuery(term);
        location.hash = "#/videos";
      }}
    >
      {content}
      {store.message && (
        <div className="toast" role="status">
          {store.message}
        </div>
      )}
    </Shell>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
