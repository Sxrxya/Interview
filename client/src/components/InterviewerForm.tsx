import { useRef, useState } from 'react';
import { interviewerSchema, ROLES, type InterviewerRole } from '../../../shared/contract.ts';
import { useRefreshInterviewers } from '../hooks/useInterviewers.ts';
import { api, ApiError } from '../services/api.ts';
import { findMiniature } from '../services/miniatures.ts';
import { slug } from '../services/slug.ts';
import type { Character } from '../types/character.ts';
import { Alcove } from './CharacterCard/CharacterCard.tsx';
import { Button } from './ui/Button.tsx';
import { Choice, Field } from './ui/Field.tsx';

interface InterviewerFormProps {
  person: Character | null;
  onBusy: (busy: boolean) => void;
  onDone: (message: string) => void;
}

export function InterviewerForm({ person, onBusy, onDone }: InterviewerFormProps) {
  const refresh = useRefreshInterviewers();
  const [name, setName] = useState(person?.name ?? '');
  const [designation, setDesignation] = useState(person?.designation ?? '');
  const [role, setRole] = useState<InterviewerRole>(person?.role ?? 'Assistant');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);

  const save = async () => {
    if (locked.current) return;
    const parsed = interviewerSchema.safeParse({ name, designation, role });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    locked.current = true;
    setBusy(true);
    onBusy(true);
    setErrors({});
    try {
      if (person) await api.updateInterviewer(person.id, person.isFixed ? { designation: parsed.data.designation } : parsed.data);
      else await api.createInterviewer(parsed.data);
      onDone(person ? `${parsed.data.name} updated.` : `${parsed.data.name} joined the roster.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong. Try again.';
      setErrors(error instanceof ApiError && Object.keys(error.fields).length ? error.fields : { form: message });
    } finally {
      void refresh();
      locked.current = false;
      setBusy(false);
      onBusy(false);
    }
  };

  return (
    <form
      noValidate
      className="grid sm:grid-cols-[270px_1fr]"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className={`on-dark flex flex-col items-center justify-center gap-6 px-8 py-10 text-ivory transition-colors duration-500 ${role === 'Captain' ? 'bg-burgundy' : 'bg-slate'}`}>
        <Alcove name={name} role={role} variant={person?.variant ?? 0} className="w-[170px] text-[20px]" />
        {slug(name) && !findMiniature(name) && (
          <p className="text-center text-sm text-ivory/85 wrap-anywhere">
            To use a miniature, add an image named <strong className="font-semibold text-ivory">{slug(name)}.png</strong> to the miniatures folder.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-5 p-8 pt-10">
        <h2 className="pr-10 text-4xl">{person ? 'Edit interviewer' : 'Add interviewer'}</h2>
        <Field label="Full name" error={errors.name} hint={person?.isFixed ? 'The name and role of a permanent captain cannot change.' : undefined}>
          {(props) => <input {...props} className="control" maxLength={100} autoComplete="off" disabled={busy || person?.isFixed} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Designation" error={errors.designation}>
          {(props) => <input {...props} className="control" maxLength={100} autoComplete="off" disabled={busy} placeholder="Senior Developer" value={designation} onChange={(e) => setDesignation(e.target.value)} />}
        </Field>
        <Choice label="Place in the draw" name="interviewer-role" options={ROLES} value={role} onChange={setRole} error={errors.role} disabled={busy || person?.isFixed} />
        {errors.form && <p role="alert" className="text-danger">{errors.form}</p>}
        <Button type="submit" busy={busy} className="mt-2">{busy ? 'Saving' : person ? 'Save changes' : 'Add to roster'}</Button>
      </div>
    </form>
  );
}
