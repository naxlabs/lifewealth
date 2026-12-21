"use client";

import { useEffect, useId, useRef, type ReactNode, type TouchEvent } from "react";
import { CloseIcon } from "./Icons";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Native <dialog> shown as a bottom sheet on phones and a centred dialog on
 * desktop. Focus trapping, Escape and the backdrop come from the platform;
 * dragging the handle down or tapping outside also closes it.
 */
export function BottomSheet({ open, onClose, title, children, footer }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const onTouchStart = (event: TouchEvent) => {
    dragStart.current = event.touches[0]?.clientY ?? null;
  };
  const onTouchMove = (event: TouchEvent) => {
    if (dragStart.current === null || !panelRef.current) return;
    const dy = Math.max(0, (event.touches[0]?.clientY ?? 0) - dragStart.current);
    panelRef.current.style.transform = `translateY(${dy}px)`;
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (dragStart.current === null || !panelRef.current) return;
    const dy = (event.changedTouches[0]?.clientY ?? 0) - dragStart.current;
    panelRef.current.style.transform = "";
    dragStart.current = null;
    if (dy > 80) onClose();
  };

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div ref={panelRef} className="flex max-h-[88dvh] flex-col transition-transform">
        <div
          className="flex shrink-0 touch-none justify-center pt-2 pb-1 lg:hidden"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          aria-hidden
        >
          <span className="h-1.5 w-10 rounded-full bg-line" />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2 px-5 pt-2 pb-3">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 grid size-11 place-items-center rounded-full text-muted hover:bg-surface"
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
