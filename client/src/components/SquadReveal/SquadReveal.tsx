import { motion } from 'motion/react';
import type { InterviewDetails } from '../../../../shared/contract.ts';
import { formatDateTime } from '../../../../shared/time.ts';
import type { Character, CharacterSquad } from '../../types/character.ts';
import { CharacterCard } from '../CharacterCard/CharacterCard.tsx';
import { Button } from '../ui/Button.tsx';
import { Flecks } from './Flecks.tsx';

interface SquadRevealProps {
  squad: CharacterSquad;
  details: InterviewDetails;
  timezone: string;
  saving: boolean;
  problem: string | null;
  onOpen: (person: Character) => void;
  onShuffle: () => void;
  onConfirm: () => void;
}

/** The captain arrives first and alone; the assistants follow from opposite sides. */
const CAPTAIN_RUN = { from: 'left', delay: 0.45, strides: 7, runTime: 1.25 } as const;
const ASSISTANT_RUNS = [
  { from: 'left', delay: 2.15, strides: 5, runTime: 0.8 },
  { from: 'right', delay: 2.4, strides: 5, runTime: 0.8 },
] as const;

const enter = (delay: number, y = 40) => ({
  initial: { opacity: 0, y },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.7, ease: [0.22, 0.9, 0.24, 1] as const },
});

export function SquadReveal({ squad, details, timezone, saving, problem, onOpen, onShuffle, onConfirm }: SquadRevealProps) {
  const { captain, assistants } = squad;
  return (
    <div className="relative flex size-full flex-col items-center justify-between gap-5 px-4 py-6 lg:gap-[2cqh] lg:py-[3cqh]">
      <Flecks />

      <motion.header {...enter(0.1, -16)} className="relative text-center">
        <h1 className="text-[clamp(1.9rem,5.2cqh,3rem)]">{details.candidateName}</h1>
        <p className="mt-1 text-[15px] text-ivory/80">
          {details.jobRole}, {details.mode === 'Online' ? 'online' : 'in person'}, {formatDateTime(details.scheduledAt, timezone)}
        </p>
      </motion.header>

      <div className="relative flex flex-col items-center gap-6 lg:gap-[3.4cqh]" role="group" aria-label="Selected panel">
        <motion.div {...enter(0, 70)}>
          <CharacterCard person={captain} onOpen={onOpen} entrance={CAPTAIN_RUN} className="h-[300px] text-[26px] lg:h-[clamp(225px,39cqh,440px)] lg:text-[clamp(22px,3.5cqh,32px)]" />
          <span className="sr-only">Captain</span>
        </motion.div>
        <div className="flex justify-center gap-10 sm:gap-20 lg:gap-[clamp(90px,17cqw,210px)]">
          {assistants.map((person, i) => (
            <motion.div key={person.id} {...enter(1.5 + i * 0.12)}>
              <CharacterCard person={person} onOpen={onOpen} entrance={ASSISTANT_RUNS[i]} className="h-[205px] text-[17px] sm:text-[19px] lg:h-[clamp(140px,24cqh,280px)] lg:text-[clamp(16px,2.3cqh,21px)]" />
              <span className="sr-only">Assistant {i + 1}</span>
            </motion.div>
          ))}
        </div>
      </div>

      <motion.footer {...enter(2.3, 20)} className="relative flex w-full flex-col items-center gap-3">
        {problem && <p role="alert" className="max-w-xl rounded-sm bg-ivory px-4 py-2 text-center text-[15px] text-danger">{problem}</p>}
        <div className="flex w-full flex-wrap justify-center gap-3">
          <Button tone="outline-light" onClick={onShuffle} disabled={saving}>Shuffle again</Button>
          <Button tone="ivory" onClick={onConfirm} busy={saving}>
            {saving ? 'Saving to Teable' : problem ? 'Try confirming again' : 'Confirm interview'}
          </Button>
        </div>
      </motion.footer>
    </div>
  );
}
