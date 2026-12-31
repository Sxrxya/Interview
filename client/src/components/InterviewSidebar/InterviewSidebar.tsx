import { Dices } from 'lucide-react';
import { MODES } from '../../../../shared/contract.ts';
import { zoneLabel } from '../../../../shared/time.ts';
import { useRoulette } from '../../hooks/useRoulette.tsx';
import { useTimezone } from '../../hooks/useConfig.ts';
import { Button } from '../ui/Button.tsx';
import { Choice, Field } from '../ui/Field.tsx';

export function InterviewSidebar() {
  const { form, errors, phase, busy, canDraw, change, roll } = useRoulette();
  const zone = zoneLabel(useTimezone());
  const rolling = phase === 'calling' || phase === 'rolling';

  return (
    <form
      noValidate
      aria-label="Interview details"
      className="flex flex-col gap-5 bg-ivory p-6 lg:justify-center lg:overflow-y-auto lg:px-8"
      onSubmit={(e) => {
        e.preventDefault();
        void roll();
      }}
    >
      <Field label="Candidate name" error={errors.candidateName}>
        {(props) => (
          <input {...props} className="control" autoComplete="off" maxLength={120} disabled={busy} value={form.candidateName} onChange={(e) => change('candidateName', e.target.value)} />
        )}
      </Field>
      <Choice label="Interview mode" name="mode" options={MODES} value={form.mode} onChange={(v) => change('mode', v)} error={errors.mode} disabled={busy} />
      <Field label="Role" error={errors.jobRole}>
        {(props) => (
          <input {...props} className="control" autoComplete="off" maxLength={120} disabled={busy} placeholder="Position being filled" value={form.jobRole} onChange={(e) => change('jobRole', e.target.value)} />
        )}
      </Field>
      <Field label={`Date (${zone})`} error={errors.when}>
        {(props) => (
          <input {...props} type="datetime-local" className="control" disabled={busy} value={form.when} onChange={(e) => change('when', e.target.value)} />
        )}
      </Field>
      <Button type="submit" disabled={busy || !canDraw} className="group mt-3 min-h-16 w-full text-lg">
        <Dices className={`size-6 transition-transform duration-500 ease-stage group-hover:-rotate-[24deg] group-hover:scale-110 ${rolling ? 'animate-spin' : ''}`} aria-hidden="true" />
        {rolling ? 'Rolling' : 'Roll the dice'}
      </Button>
    </form>
  );
}
