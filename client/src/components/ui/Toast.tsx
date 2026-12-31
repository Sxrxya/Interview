import { Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';

const ToastContext = createContext<(message: ReactNode) => void>(() => {});
export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: ReactNode } | null>(null);
  const show = useCallback((message: ReactNode) => setToast({ id: Date.now(), message }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext value={show}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.35, ease: [0.22, 0.9, 0.24, 1] }}
              className="pointer-events-auto flex items-center gap-3 rounded-sm bg-paper px-5 py-3.5 font-medium text-ink shadow-[0_18px_50px_-12px_rgb(51_6_15/0.6)]"
            >
              <Check className="size-5 shrink-0 text-burgundy" aria-hidden="true" />
              <span>{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}
