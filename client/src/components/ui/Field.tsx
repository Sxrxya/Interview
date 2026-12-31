import { useId, type ReactNode } from 'react';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode;
}

export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-danger' : 'text-muted'}`}>{note}</p>}
    </div>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  name: string;
  options: readonly T[];
  value: T | '';
  onChange: (value: T) => void;
  error?: string;
  disabled?: boolean;
}

/** A radio group drawn as a segmented control. */
export function Choice<T extends string>({ label, name, options, value, onChange, error, disabled }: ChoiceProps<T>) {
  const id = useId();
  return (
    <fieldset disabled={disabled} aria-describedby={error ? id : undefined} className="disabled:opacity-60">
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className={`grid auto-cols-fr grid-flow-col overflow-hidden rounded-sm border bg-paper ${error ? 'border-danger' : 'border-line'}`}>
        {options.map((option) => (
          <label
            key={option}
            className="grid min-h-[46px] place-items-center px-3 text-[15px] transition-colors not-first:border-l not-first:border-line hover:bg-burgundy/5 has-checked:bg-burgundy has-checked:font-semibold has-checked:text-ivory has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-current"
          >
            <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} className="sr-only" />
            {option}
          </label>
        ))}
      </div>
      {error && <p id={id} className="mt-1.5 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}
