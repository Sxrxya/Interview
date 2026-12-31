import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import type { InterviewerRole } from '../../../../shared/contract.ts';
import { findMiniature } from '../../services/miniatures.ts';
import type { Character } from '../../types/character.ts';
import { Figurine } from './Figurine.tsx';
import { RunIn, type Entrance } from './RunIn.tsx';

interface AlcoveProps {
  name: string;
  role: InterviewerRole;
  variant?: number;
  inactive?: boolean;
  /** Raises the figure from behind the plinth, after this many seconds. */
  riseDelay?: number;
  /** Has the figure run on from the edge of the stage and jump onto the plinth. */
  entrance?: Entrance;
  className?: string;
  /** Wraps the niche and plinth, e.g. in a button. */
  children?: (alcove: ReactNode) => ReactNode;
}

/** Presentation only: a figure standing in an arched niche. Swap this to restyle every character. */
export function Alcove({ name, role, variant = 0, inactive, riseDelay, entrance, className = '', children }: AlcoveProps) {
  const [landed, setLanded] = useState(false);
  const image = findMiniature(name);
  const figure = image ? (
    <img
      src={image.url}
      alt=""
      draggable={false}
      className={`absolute inset-0 size-full ${image.opaque ? 'rounded-t-full object-cover' : 'object-contain object-bottom drop-shadow-[0_10px_12px_rgb(0_0_0/0.35)]'}`}
    />
  ) : (
    <Figurine role={role} variant={variant} />
  );
  const standing = (
    <span className="alcove-float" style={{ '--float-delay': `${variant * -1.7}s` } as React.CSSProperties}>
      {figure}
    </span>
  );

  const alcove = (
    <span className="flex size-full flex-col">
      <span className="alcove-niche">
        <span className="alcove-light" />
        <span className="alcove-figure" style={image?.opaque ? { inset: 0 } : undefined}>
          {entrance ? (
            <RunIn {...entrance} onLand={() => setLanded(true)}>{standing}</RunIn>
          ) : (
            <motion.span
              className="absolute inset-0"
              initial={riseDelay === undefined ? false : { y: '104%' }}
              animate={{ y: 0 }}
              transition={{ delay: riseDelay, duration: 1.05, ease: [0.2, 0.85, 0.25, 1] }}
            >
              {standing}
            </motion.span>
          )}
        </span>
      </span>
      <span className="alcove-plinth">{name || 'Name'}</span>
    </span>
  );

  return (
    <div className={`alcove ${className}`} data-role={role} data-inactive={inactive || undefined} data-entrance={entrance && (landed ? 'landed' : 'running')}>
      {children ? children(alcove) : alcove}
    </div>
  );
}

interface CharacterCardProps {
  person: Character;
  onOpen: (person: Character) => void;
  entrance?: Entrance;
  className?: string;
}

/** An interviewer the administrator can open. Opening a profile never affects the draw. */
export function CharacterCard({ person, onOpen, entrance, className }: CharacterCardProps) {
  return (
    <Alcove {...person} inactive={!person.isActive} entrance={entrance} className={className}>
      {(alcove) => (
        <button type="button" className="alcove-button h-full" onClick={() => onOpen(person)} aria-label={`View ${person.name}'s profile`}>
          {alcove}
        </button>
      )}
    </Alcove>
  );
}
