import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ChartColumn,
  CheckCheck,
  Database,
  FileText,
  LayoutDashboard,
  Menu,
  Search,
  X,
  Settings,
  SlidersHorizontal,
  SquarePlay,
} from "./Icons";

export const navGroups = [
  {
    title: "工作空间",
    items: [
      { id: "dashboard", name: "仪表盘", icon: LayoutDashboard },
      { id: "videos", name: "视频库", icon: SquarePlay },
      { id: "jobs", name: "任务管理", icon: CheckCheck },
      { id: "templates", name: "总结模板", icon: FileText },
    ],
  },
  {
    title: "系统管理",
    items: [
      { id: "providers", name: "模型配置", icon: SlidersHorizontal },
      { id: "usage", name: "用量统计", icon: ChartColumn },
      { id: "storage", name: "存储管理", icon: Database },
      { id: "settings", name: "系统设置", icon: Settings },
    ],
  },
];
interface ShellProps {
  readonly page: string;
  readonly reading: boolean;
  readonly children: ReactNode;
  readonly onSearch: (value: string) => void;
}
export default function Shell({ page, reading, children, onSearch }: ShellProps) {
  const [drawer, setDrawer] = useState(false);
  const [term, setTerm] = useState("");
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function close() {
      setDrawer(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        menuButton.current?.focus();
      }
    }
    window.addEventListener("hashchange", close);
    if (drawer) window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("hashchange", close);
      window.removeEventListener("keydown", escape);
    };
  }, [drawer]);
  return (
    <div className="app-shell">
      <header className="top-bar">
        <button
          className="icon mobile-menu"
          ref={menuButton}
          aria-label={drawer ? "关闭导航" : "打开导航"}
          aria-controls="workspace-navigation"
          aria-expanded={drawer}
          onClick={() => setDrawer(!drawer)}
        >
          {drawer ? <X size={21} /> : <Menu size={21} />}
        </button>
        <a className="brand" href="#/videos">
          Video Knowledge
        </a>
        <form
          className="global-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            onSearch(term);
          }}
        >
          <button type="submit" className="icon" aria-label="搜索视频库">
            <Search size={16} />
          </button>
          <input
            aria-label="全局搜索"
            type="search"
            placeholder="全局搜索…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </form>
        <a className="icon" aria-label="系统设置" href="#/settings">
          <Settings size={18} />
        </a>
        <img className="profile" src="/profile.jpg" alt="个人工作空间头像" width="32" height="32" />
      </header>
      {drawer && (
        <button
          tabIndex={-1}
          aria-label="关闭导航遮罩"
          className="nav-scrim"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside
        className={"side-nav" + (drawer ? " opened" : "")}
        id="workspace-navigation"
        aria-label="主导航"
      >
        {reading && (
          <div className="workspace-identity">
            <SquarePlay size={24} />
            <div>
              <strong>工作空间</strong>
              <small>个人视频知识库</small>
            </div>
          </div>
        )}
        {navGroups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            {!reading && <h2>{group.title}</h2>}
            {group.items.map(({ id, name, icon: Icon }) => (
              <a
                key={id}
                href={"#/" + id}
                aria-current={page === id ? "page" : undefined}
                onClick={() => setDrawer(false)}
              >
                <Icon size={18} />
                {name}
              </a>
            ))}
          </nav>
        ))}
      </aside>
      <main className={"workspace page-" + page} id="main">
        {children}
      </main>
    </div>
  );
}
