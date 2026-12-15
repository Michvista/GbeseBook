"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "@/components/icons";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  wide?: boolean;
  preventClose?: boolean;
}

export function Sheet({ open, onClose, title, eyebrow, children, wide, preventClose }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`sheet ${wide ? "sheet--wide" : ""}`}
      aria-labelledby="sheet-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!preventClose) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !preventClose) onClose();
      }}
    >
      <div className="sheet__paper">
        <div className="sheet__handle" aria-hidden="true" />
        <header className="sheet__header">
          <div>
            {eyebrow ? <p className="sheet__eyebrow">{eyebrow}</p> : null}
            <h2 id="sheet-title">{title}</h2>
          </div>
          {preventClose ? null : (
            <button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog">
              <Icon name="x" />
            </button>
          )}
        </header>
        <div className="sheet__content">{children}</div>
      </div>
    </dialog>
  );
}
