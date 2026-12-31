import type { ReactNode } from 'react';

/** Empty, error and setup messages. Inherits its colour from the surface it sits on. */
export function Notice({ title, children, action, alert }: { title: string; children?: ReactNode; action?: ReactNode; alert?: boolean }) {
  return (
    <div role={alert ? 'alert' : undefined} className="mx-auto flex max-w-lg flex-col items-center px-6 py-14 text-center">
      <h2 className="text-3xl">{title}</h2>
      {children && <div className="mt-3 text-pretty opacity-85">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
