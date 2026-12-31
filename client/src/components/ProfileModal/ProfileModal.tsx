import type { Character } from '../../types/character.ts';
import { Alcove } from '../CharacterCard/CharacterCard.tsx';
import { Modal } from '../ui/Modal.tsx';

/** View only. Nothing here reads or changes the draw. */
export function ProfileModal({ person, onClose }: { person: Character | null; onClose: () => void }) {
  return (
    <Modal open={person !== null} onClose={onClose} label={person ? `${person.name}, profile` : 'Profile'} width={660} dark>
      {person && (
        <div className={`grid items-center gap-8 p-8 pt-12 text-ivory sm:grid-cols-[250px_1fr] sm:gap-12 sm:p-12 ${person.role === 'Captain' ? 'bg-burgundy' : 'bg-slate'}`}>
          <Alcove key={person.id} {...person} inactive={!person.isActive} riseDelay={0.12} className="mx-auto w-[210px] text-[24px] sm:w-full" />
          <div className="text-center sm:text-left">
            <h2 className="text-[2.6rem] wrap-anywhere">{person.name}</h2>
            <p className="mt-3 text-lg">{person.designation || 'No designation yet'}</p>
            <p className="mt-6 border-t border-ivory/25 pt-6 text-ivory/85">
              {person.role}
              {person.isFixed && ', permanent'}
              {!person.isActive && ', not in the draw'}
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
