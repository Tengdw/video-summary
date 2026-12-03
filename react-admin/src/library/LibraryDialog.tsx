import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

interface LibraryDialogProps {
  readonly title: string;
  readonly titleId: string;
  readonly children: ReactNode;
  readonly onClose: () => void;
  readonly compact?: boolean;
}

export default function LibraryDialog({
  title,
  titleId,
  children,
  onClose,
  compact,
}: LibraryDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`library-dialog${compact ? " library-dialog--compact" : ""}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          onClose();
      }}
    >
      <header className="library-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="library-icon-button"
          aria-label="关闭弹窗"
          onClick={onClose}
        >
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}
