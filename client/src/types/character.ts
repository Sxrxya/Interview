import type { Interviewer } from '../../../shared/contract.ts';

/** An interviewer plus the stand-in figurine shown until a miniature is uploaded. */
export interface Character extends Interviewer {
  variant: number;
}
export type CharacterSquad = { captain: Character; assistants: [Character, Character] };
