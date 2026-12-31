import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import type { DiceSceneProps } from './DiceScene.tsx';

const loadScene = () => import('./DiceScene.tsx');
const DiceScene = lazy(loadScene);

/** Fetches the 3D code ahead of the first roll. */
export const preloadDice = () => void loadScene().catch(() => undefined);

/** Longest the dice may hold up the result if rendering stalls, e.g. in a background tab. */
const STALL_LIMIT_MS = 7000;

/**
 * Purely visual. The result arrives in `draft`; this shows it landing and then calls `onSettled`.
 * If 3D cannot run on this device, the reveal goes ahead without it.
 */
export function DiceAnimation(props: DiceSceneProps) {
  const settled = useRef(props.onSettled);
  settled.current = props.onSettled;
  const released = props.draft !== null;

  useEffect(() => {
    if (!released) return;
    const timer = setTimeout(() => settled.current(), STALL_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [released]);

  return (
    <SceneBoundary fallback={<SkipDice released={released} onSettled={props.onSettled} />}>
      <Suspense fallback={null}>
        <DiceScene {...props} />
      </Suspense>
    </SceneBoundary>
  );
}

function SkipDice({ released, onSettled }: { released: boolean; onSettled: () => void }) {
  useEffect(() => {
    if (released) onSettled();
  }, [released, onSettled]);
  return null;
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
