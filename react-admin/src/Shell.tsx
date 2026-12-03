import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ChartColumn,
  CheckCheck,
  Database,
  FileText,
  LayoutDashboard,
  Menu,
  PanelsTopLeft,
  Search,
  Settings,
  SlidersHorizontal,
  SquarePlay,
  UserRound,
  X,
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
  readonly children: ReactNode;
  readonly onSearch: (value: string) => void;
}
export default function Shell({ page, children, onSearch }: ShellProps) {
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
      {drawer && (
        <button
          aria-label="关闭导航遮罩"
          className="nav-scrim"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside
        className={"side-nav" + (drawer ? " opened" : "")}
        aria-label="主导航"
      >
        <div className="brand-bar">
          <a href="#/videos" className="brand">
            <span className="brand-symbol">
              <PanelsTopLeft size={18} />
            </span>
            Video Knowledge
          </a>
          <button
            className="icon mobile-close"
            aria-label="关闭导航"
            onClick={() => setDrawer(false)}
          >
            <X size={19} />
          </button>
        </div>
        {navGroups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2>{group.title}</h2>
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
      <header className="top-bar">
        <button
          className="icon mobile-menu"
          ref={menuButton}
          aria-label="打开导航"
          aria-expanded={drawer}
          onClick={() => setDrawer(true)}
        >
          <Menu size={21} />
        </button>
        <a className="mobile-brand" href="#/videos">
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
            placeholder="搜索视频标题或作者…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </form>
        <a className="icon" aria-label="系统设置" href="#/settings">
          <Settings size={18} />
        </a>
        <span className="profile" aria-label="个人工作空间">
          <UserRound size={17} />
        </span>
      </header>
      <main className={"workspace page-" + page} id="main">
        {children}
      </main>
    </div>
  );
}
