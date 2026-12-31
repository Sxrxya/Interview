import { LockKeyhole, Plus } from 'lucide-react';
import { useState } from 'react';
import { CharacterCard } from '../components/CharacterCard/CharacterCard.tsx';
import { InterviewerForm } from '../components/InterviewerForm.tsx';
import { ProfileModal } from '../components/ProfileModal/ProfileModal.tsx';
import { Button } from '../components/ui/Button.tsx';
import { Confirm } from '../components/ui/Confirm.tsx';
import { Modal } from '../components/ui/Modal.tsx';
import { Notice } from '../components/ui/Notice.tsx';
import { useToast } from '../components/ui/Toast.tsx';
import { useInterviewers, useUpdateInterviewer } from '../hooks/useInterviewers.ts';
import type { Character } from '../types/character.ts';

export function TeamPage() {
  const roster = useInterviewers();
  const update = useUpdateInterviewer();
  const toast = useToast();
  const [profile, setProfile] = useState<Character | null>(null);
  const [editing, setEditing] = useState<{ person: Character | null; key: number } | null>(null);
  const [toggling, setToggling] = useState<Character | null>(null);
  const [formBusy, setFormBusy] = useState(false);

  const openForm = (person: Character | null) => setEditing({ person, key: Date.now() });
  const askToggle = (person: Character) => {
    update.reset();
    setToggling(person);
  };
  const toggle = () => {
    if (!toggling) return;
    const { id, name, isActive } = toggling;
    update.mutate({ id, patch: { isActive: !isActive } }, {
      onSuccess: () => {
        setToggling(null);
        toast(isActive ? `${name} is out of the draw.` : `${name} is back in the draw.`);
      },
    });
  };

  const group = (role: Character['role']) => roster.data?.filter((p) => p.role === role).sort((a, b) => Number(b.isActive) - Number(a.isActive)) ?? [];

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-5 px-6 py-10 lg:px-12">
        <h1 className="text-5xl lg:text-6xl">The roster</h1>
        <Button onClick={() => openForm(null)} disabled={!roster.data}><Plus className="size-5" aria-hidden="true" />Add interviewer</Button>
      </header>
      {roster.isPending ? (
        <div className="grid min-h-[60vh] place-items-center bg-burgundy text-ivory" role="status"><p className="font-display text-3xl">Gathering the roster</p></div>
      ) : roster.isError && !roster.data ? (
        <div className="on-dark bg-burgundy text-ivory">
          <Notice alert title="The roster could not be loaded" action={<Button tone="ivory" onClick={() => void roster.refetch()} busy={roster.isFetching}>Try again</Button>}>{roster.error.message}</Notice>
        </div>
      ) : (
        <>
          <Collection title="Captains" note="One leads every interview." people={group('Captain')} className="bg-burgundy" onOpen={setProfile} onEdit={openForm} onToggle={askToggle} />
          <Collection title="Assistants" note="Two join every interview." people={group('Assistant')} className="bg-slate" onOpen={setProfile} onEdit={openForm} onToggle={askToggle} />
        </>
      )}

      <ProfileModal person={profile} onClose={() => setProfile(null)} />
      <Modal open={editing !== null} onClose={() => setEditing(null)} label={editing?.person ? 'Edit interviewer' : 'Add interviewer'} width={760} locked={formBusy}>
        {editing && (
          <InterviewerForm
            key={editing.key} person={editing.person} onBusy={setFormBusy}
            onDone={(message) => {
              setEditing(null);
              toast(message);
            }}
          />
        )}
      </Modal>
      <Confirm
        open={toggling !== null} busy={update.isPending} error={update.error?.message} onClose={() => setToggling(null)} onConfirm={toggle}
        title={toggling?.isActive ? `Remove ${toggling.name} from the draw?` : `Return ${toggling?.name ?? ''} to the draw?`}
        action={toggling?.isActive ? 'Deactivate' : 'Reactivate'}
      >
        {toggling?.isActive ? 'They will not be picked for new interviews. Past records stay as they are, and you can bring them back at any time.' : 'They can be picked from the next roll onwards.'}
      </Confirm>
    </div>
  );
}

interface CollectionProps {
  title: string;
  note: string;
  people: Character[];
  className: string;
  onOpen: (p: Character) => void;
  onEdit: (p: Character) => void;
  onToggle: (p: Character) => void;
}

const quiet = 'min-h-11 px-2 sm:px-3 text-sm font-semibold text-ivory underline decoration-ivory/40 underline-offset-4 transition-colors hover:decoration-ivory';

function Collection({ title, note, people, className, onOpen, onEdit, onToggle }: CollectionProps) {
  return (
    <section aria-label={title} className={`on-dark grid gap-x-12 gap-y-10 px-6 py-14 text-ivory lg:grid-cols-[220px_1fr] lg:px-12 lg:py-20 ${className}`}>
      <header>
        <h2 className="text-5xl">{title}</h2>
        <p className="mt-3 text-ivory/85">{note}</p>
      </header>
      {people.length === 0 ? (
        <p className="self-center text-lg text-ivory/85">Nobody here yet. Add an interviewer to fill the first alcove.</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(136px,1fr))] gap-x-9 gap-y-12 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-x-12">
          {people.map((person) => (
            <li key={person.id} className="mx-auto w-full max-w-[230px]">
              <CharacterCard person={person} onOpen={onOpen} className="text-[19px] sm:text-[24px]" />
              <p className="mt-4 min-h-6 text-center text-[15px] text-ivory/90">{person.isActive ? person.designation : 'Not in the draw'}</p>
              <div className="flex flex-wrap items-center justify-center">
                <button type="button" className={quiet} onClick={() => onEdit(person)} aria-label={`Edit ${person.name}`}>Edit</button>
                {person.isFixed ? (
                  <span className="inline-flex min-h-11 items-center gap-1 px-2 text-sm text-ivory/85 sm:px-3"><LockKeyhole className="size-3.5" aria-hidden="true" />Permanent</span>
                ) : (
                  <button type="button" className={quiet} onClick={() => onToggle(person)} aria-label={`${person.isActive ? 'Deactivate' : 'Reactivate'} ${person.name}`}>
                    {person.isActive ? 'Deactivate' : 'Reactivate'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
