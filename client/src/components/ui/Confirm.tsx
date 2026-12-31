import type { ReactNode } from 'react';
import { Button } from './Button.tsx';
import { Modal } from './Modal.tsx';

interface ConfirmProps {
  open: boolean;
  title: string;
  children: ReactNode;
  action: string;
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function Confirm({ open, title, children, action, busy, error, onConfirm, onClose }: ConfirmProps) {
  return (
    <Modal open={open} onClose={onClose} label={title} width={460} locked={busy}>
      <div className="p-8">
        <h2 className="pr-10 text-3xl">{title}</h2>
        <p className="mt-3 text-pretty text-muted">{children}</p>
        {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <Button tone="outline" onClick={onClose} disabled={busy}>Go back</Button>
          <Button onClick={onConfirm} busy={busy}>{action}</Button>
        </div>
      </div>
    </Modal>
  );
}
