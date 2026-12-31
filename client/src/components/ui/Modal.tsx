import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  label: string;
  width?: number;
  /** Blocks Escape and backdrop dismissal while something is being saved. */
  locked?: boolean;
  dark?: boolean;
  children: ReactNode;
}

/** The native dialog supplies focus trapping, Escape and background inertness. */
export function Modal({ open, onClose, label, width, locked = false, dark = false, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // Keep the last content mounted so it stays visible while the dialog animates out.
  const content = useRef<ReactNode>(null);
  if (open) content.current = children;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`modal ${dark ? 'on-dark' : ''}`}
      style={width ? ({ '--modal-width': `${width}px` } as React.CSSProperties) : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) onClose();
      }}
      onClose={() => open && onClose()}
      onMouseDown={(e) => e.target === e.currentTarget && !locked && onClose()}
    >
      <div className="relative">
        {content.current}
        <button
          type="button"
          onClick={onClose}
          disabled={locked}
          aria-label="Close"
          className={`absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-full transition-colors ${dark ? 'text-ivory hover:bg-ivory/15' : 'bg-ivory text-muted hover:text-burgundy'}`}
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
    </dialog>
  );
}
