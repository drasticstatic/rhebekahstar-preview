"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import ScrollJump from "@/components/chrome/ScrollJump";
import { openPanel, panel, type PanelName } from "@/stores/dash";
import { page } from "@/util/base";

/**
 * A panel that opens over the page: how a ride is offered, the preview's
 * note, the support window, the list of places to go. It is the browser's own
 * dialog, so while it is open the page behind cannot be reached, Tab stays
 * inside it, and Escape closes it. A click on the dimmed page closes it too.
 *
 * What it holds arrives as children, drawn on the server side, so the words
 * are in the page whether or not it is ever opened.
 */
export default function Panel({
  name,
  labelledBy,
  className,
  close,
  jump,
  children,
}: {
  name: Exclude<PanelName, "">;
  /** The id of the heading inside, so the panel is named by it. */
  labelledBy: string;
  className?: string;
  close: string;
  jump: { bottom: string; top: string };
  children: ReactNode;
}) {
  const open = panel.use() === name;
  const box = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={box}
      className={className ? `panel ${className}` : "panel"}
      data-panel={name}
      aria-labelledby={labelledBy}
      onClose={() => {
        if (panel.get() === name) panel.set("");
      }}
      onClick={(e) => {
        /* The panel fills its dialog edge to edge, so a click whose target is the dialog itself landed outside it. */
        if (e.target === e.currentTarget) panel.set("");
      }}
    >
      <div className="panel-inner">
        <button type="button" className="icon-btn panel-close" onClick={() => panel.set("")} aria-label={close}>
          <X aria-hidden="true" />
        </button>
        {children}
        <ScrollJump labels={jump} />
      </div>
    </dialog>
  );
}

/** A link that opens a panel. Without scripts it is a plain link to the same words on a page. */
export function PanelLink({
  name,
  href,
  className,
  children,
}: {
  name: Exclude<PanelName, "">;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={page(href)}
      className={className}
      aria-haspopup="dialog"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openPanel(name);
      }}
    >
      {children}
    </a>
  );
}

/** A button that opens a panel. */
export function PanelButton({
  name,
  className,
  title,
  children,
}: {
  name: Exclude<PanelName, "">;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button type="button" className={className} title={title} aria-haspopup="dialog" onClick={() => openPanel(name)}>
      {children}
    </button>
  );
}
