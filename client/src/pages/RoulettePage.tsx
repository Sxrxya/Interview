import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CharacterCard } from '../components/CharacterCard/CharacterCard.tsx';
import { DiceAnimation, preloadDice } from '../components/DiceAnimation/DiceAnimation.tsx';
import { InterviewSidebar } from '../components/InterviewSidebar/InterviewSidebar.tsx';
import { ProfileModal } from '../components/ProfileModal/ProfileModal.tsx';
import { SquadReveal } from '../components/SquadReveal/SquadReveal.tsx';
import { Button } from '../components/ui/Button.tsx';
import { Notice } from '../components/ui/Notice.tsx';
import { useRoulette } from '../hooks/useRoulette.tsx';
import { useTimezone } from '../hooks/useConfig.ts';
import type { Character } from '../types/character.ts';

export function RoulettePage() {
  const roulette = useRoulette();
  const { phase, draft, squad, captains, assistants, settle } = roulette;
  const timezone = useTimezone();
  const [profile, setProfile] = useState<Character | null>(null);
  const stage = useRef<HTMLElement>(null);

  useEffect(() => {
    // Leaving mid-roll unmounts the dice, so coming back goes straight to the result.
    if (phase === 'rolling') settle();
    const timer = setTimeout(preloadDice, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arrival
  }, []);

  const rolling = phase === 'calling' || phase === 'rolling';
  // On phones the stage sits below the form, so bring it into view for the roll.
  useEffect(() => {
    if (rolling && window.matchMedia('(width < 64rem)').matches) stage.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [rolling]);

  const revealed = squad && draft && (phase === 'revealed' || phase === 'saving');
  const scene = rolling ? 'dice' : revealed ? `squad-${draft.interviewId}` : 'gallery';

  return (
    <div className="grid lg:h-[calc(100dvh-68px)] lg:min-h-[600px] lg:grid-cols-[340px_1fr] xl:grid-cols-[372px_1fr]">
      <InterviewSidebar />
      <section
        ref={stage}
        data-stage
        aria-label="Panel selection"
        className={`on-dark relative overflow-hidden text-ivory transition-colors duration-700 [container-type:inline-size] lg:min-h-0 lg:overflow-y-auto lg:[container-type:size] ${scene === 'gallery' ? 'min-h-[430px] bg-burgundy' : 'min-h-[max(620px,100dvh)] bg-night'}`}
      >
        <p className="sr-only" role="status">
          {rolling ? 'Rolling the dice' : revealed ? `${squad.captain.name} is captain, with ${squad.assistants[0].name} and ${squad.assistants[1].name}.` : ''}
        </p>
        <AnimatePresence mode="wait">
          <motion.div
            key={scene}
            className={scene === 'dice' ? 'absolute inset-0' : 'relative flex min-h-[inherit] flex-col lg:h-full'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: scene === 'gallery' ? 0.96 : 1 }}
            transition={{ duration: 0.24 }}
          >
            {scene === 'dice' ? (
              <DiceAnimation captains={captains} assistants={assistants} draft={phase === 'rolling' ? draft : null} onSettled={settle} />
            ) : revealed ? (
              <SquadReveal
                squad={squad} details={draft.details} timezone={timezone} saving={phase === 'saving'} problem={roulette.problem}
                onOpen={setProfile} onShuffle={() => void roulette.roll()} onConfirm={() => void roulette.confirm()}
              />
            ) : (
              <Gallery onOpen={setProfile} />
            )}
          </motion.div>
        </AnimatePresence>
      </section>
      <ProfileModal person={profile} onClose={() => setProfile(null)} />
    </div>
  );
}

function Gallery({ onOpen }: { onOpen: (person: Character) => void }) {
  const { roster, captains, assistants, canDraw, problem } = useRoulette();

  if (roster.isPending) {
    return (
      <div className="flex flex-1 items-end justify-center gap-10 px-6 pt-16 pb-24" role="status" aria-label="Loading captains">
        {[0, 1, 2].map((i) => (
          <div key={i} className="aspect-[3/4.7] w-[clamp(90px,20cqw,250px)] animate-[breathe_1.8s_ease-in-out_infinite] rounded-t-full bg-wine" style={{ animationDelay: `${i * 0.2}s` }} />
        ))}
      </div>
    );
  }
  if (roster.isError && !roster.data) {
    return (
      <div className="flex flex-1 items-center">
        <Notice alert title="The roster could not be loaded" action={<Button tone="ivory" onClick={() => void roster.refetch()} busy={roster.isFetching}>Try again</Button>}>
          {roster.error.message}
        </Notice>
      </div>
    );
  }

  const many = captains.length > 3;
  return (
    <div className="flex flex-1 flex-col">
      <header className="px-6 pt-10 text-center lg:pt-[6cqh]">
        <h1 className="text-[clamp(2.6rem,6.4cqw,4.75rem)]">Who will lead?</h1>
        <p role={problem ? 'alert' : undefined} className={problem ? 'mx-auto mt-4 max-w-xl rounded-sm bg-ivory px-4 py-2 text-danger' : 'mt-3 text-ivory/85'}>
          {problem ?? (canDraw ? 'One captain and two assistants, drawn entirely by chance.' : null)}
        </p>
        {!canDraw && (
          <p className="mx-auto mt-4 max-w-xl rounded-sm bg-ivory px-4 py-2 text-ink">
            The draw needs at least one active captain and two active assistants. There {captains.length === 1 ? 'is' : 'are'} {captains.length} and {assistants.length} right now.{' '}
            <Link to="/team" className="font-semibold text-burgundy underline underline-offset-4">Manage the team</Link>
          </p>
        )}
      </header>
      {/* The floor the alcoves stand on */}
      <div className="relative mt-auto pt-10">
        <div className="absolute inset-x-0 bottom-0 h-[92px] bg-wine lg:h-[13cqh]" aria-hidden="true" />
        <ul className={`relative flex items-end gap-x-[clamp(24px,4.6cqw,76px)] px-8 pt-3 pb-10 lg:pb-[7cqh] ${many ? 'snap-x overflow-x-auto [justify-content:safe_center]' : 'justify-center'}`}>
          {captains.map((person, i) => (
            <motion.li key={person.id} className="shrink-0 snap-center" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.1, duration: 0.8, ease: [0.22, 0.9, 0.24, 1] }}>
              <CharacterCard
                person={person} onOpen={onOpen}
                className={`text-[clamp(15px,2.9cqw,30px)] ${many ? 'w-[clamp(130px,17cqw,220px)]' : 'w-[clamp(84px,25cqw,310px)] lg:max-w-[calc(57cqh*0.638)]'}`}
              />
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}
