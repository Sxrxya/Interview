import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';

const TONES = {
  burgundy: 'bg-burgundy text-ivory hover:bg-wine disabled:hover:bg-burgundy',
  ivory: 'bg-ivory text-burgundy hover:bg-white',
  outline: 'border border-burgundy/35 text-burgundy hover:border-burgundy hover:bg-burgundy/5',
  'outline-light': 'border border-ivory/45 text-ivory hover:border-ivory hover:bg-ivory/10',
  danger: 'bg-danger text-ivory hover:bg-wine',
} as const;

interface ButtonProps extends ComponentProps<'button'> {
  tone?: keyof typeof TONES;
  busy?: boolean;
}

export function Button({ tone = 'burgundy', busy = false, disabled, className = '', children, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-sm px-6 text-[15px] font-semibold transition-colors duration-200 active:translate-y-px disabled:opacity-55 ${TONES[tone]} ${className}`}
      {...props}
    >
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
