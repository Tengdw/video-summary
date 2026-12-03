import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export interface PageHeaderProps {
  readonly title: string;
  readonly description?: string;
  readonly children?: ReactNode;
}
export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <div className="mgmt-heading">
      <div>
        <h1 className="page-title">{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {children && <div className="mgmt-actions">{children}</div>}
    </div>
  );
}

export interface SectionProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly actions?: ReactNode;
  readonly className?: string;
}
export function Section({
  title,
  children,
  actions,
  className = "",
}: SectionProps) {
  return (
    <section className={`panel mgmt-section ${className}`}>
      <div className="mgmt-section-heading">
        <h2>{title}</h2>
        {actions && <div className="mgmt-actions">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export interface StatProps {
  readonly label: string;
  readonly value: ReactNode;
  readonly note?: string;
  readonly href?: string;
  readonly symbol?: string;
}
export function Stat({ label, value, note, href, symbol }: StatProps) {
  const content = (
    <>
      <div className="mgmt-stat-label">
        <span>{label}</span>
        <span className="mgmt-stat-symbol" aria-hidden="true">
          {symbol || "↗"}
        </span>
      </div>
      <div className="mgmt-stat-value">{value}</div>
      {note && <small className="muted">{note}</small>}
    </>
  );
  return href ? (
    <a className="panel mgmt-stat" href={href}>
      {content}
    </a>
  ) : (
    <div className="panel mgmt-stat">{content}</div>
  );
}

export interface ToggleProps {
  readonly checked: boolean;
  readonly onChange: (value: boolean) => void;
  readonly label: string;
  readonly disabled?: boolean;
}
export function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  return (
    <button
      className="mgmt-toggle"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export interface ModalProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly onClose: () => void;
}
export function Modal({ title, children, onClose }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      className="mgmt-modal"
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-label={title}
    >
      <div className="mgmt-modal-inner">
        <div className="mgmt-section-heading">
          <h2>{title}</h2>
          <button
            className="mgmt-icon-btn"
            type="button"
            aria-label="关闭弹窗"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readStored(key, fallback));
  const save = (next: T) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setValue(next);
      return true;
    } catch {
      return false;
    }
  };
  return [value, save] as const;
}

export type Notify = (message: string) => void;
export const durationText = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
    : `${minutes}m`;
};

export const videoDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
