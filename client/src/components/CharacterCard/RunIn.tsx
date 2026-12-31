import { animate, useReducedMotion } from 'motion/react';
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { playFootstep, playLandingBoing, playLeap } from '../../services/sounds.ts';
import { footfalls, landingTime, runPose, totalTime, type RunPlan } from './run.ts';

export interface Entrance {
  from: 'left' | 'right';
  delay: number;
  strides: number;
  runTime: number;
}

interface RunInProps extends Entrance {
  onLand: () => void;
  children: ReactNode;
}

/** How far each after-image trails behind, in seconds, and how visible it is. */
const TRAIL = [[0.045, 0.3], [0.09, 0.18], [0.14, 0.09]] as const;

/**
 * Brings a figure on from the edge of the nearest `[data-stage]`, along the floor and up onto its
 * plinth. One clock drives the figure, its shadow and its trail, so they can never drift apart.
 */
export function RunIn({ from, delay, strides, runTime, onLand, children }: RunInProps) {
  const root = useRef<HTMLSpanElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const ghosts = useRef<(HTMLSpanElement | null)[]>([]);
  const land = useRef(onLand);
  land.current = onLand;
  const reducedMotion = useReducedMotion();
  const [plan, setPlan] = useState<RunPlan | null>(null);

  useLayoutEffect(() => {
    const box = root.current?.getBoundingClientRect();
    if (!box || reducedMotion) return void land.current();
    const stage = root.current!.closest('[data-stage]')?.getBoundingClientRect() ?? { left: 0, right: window.innerWidth };
    const alcove = root.current!.closest<HTMLElement>('.alcove')!;
    setPlan({
      direction: from === 'left' ? 1 : -1,
      distance: (from === 'left' ? box.right - stage.left : stage.right - box.left) + 40,
      takeoff: alcove.offsetWidth * 0.98,
      floor: alcove.querySelector<HTMLElement>('.alcove-plinth')!.offsetHeight,
      height: box.height,
      strides,
      runTime,
    });
  }, [from, strides, runTime, reducedMotion]);

  useLayoutEffect(() => {
    if (!plan) return;
    let landed = false;
    let leaped = false;
    let nextStep = 0;
    const steps = footfalls(plan);
    const place = (element: HTMLElement | null, time: number) => {
      const p = runPose(plan, time);
      if (element) element.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.rotate}deg) scale(${p.scaleX}, ${p.scaleY})`;
      return p;
    };
    const draw = (time: number) => {
      const pose = place(figure.current, time);
      while (nextStep < steps.length && time >= steps[nextStep]!.time) {
        playFootstep(nextStep);
        nextStep++;
      }
      if (!leaped && time >= plan.runTime) {
        leaped = true;
        playLeap();
      }
      TRAIL.forEach(([lag, opacity], i) => {
        const ghost = ghosts.current[i];
        place(ghost ?? null, time - lag);
        if (ghost) ghost.style.opacity = String(time > lag && time < landingTime(plan) ? opacity : 0);
      });
      if (shadow.current) {
        const lift = Math.max(plan.floor - pose.y, 0) / plan.height;
        shadow.current.style.transform = `translateX(${pose.x}px) scale(${Math.max(1 - lift * 1.6, 0.35)})`;
        shadow.current.style.opacity = String(time < landingTime(plan) ? 0.55 * Math.max(1 - lift * 1.8, 0.15) : 0);
      }
      if (!landed && time >= landingTime(plan)) {
        landed = true;
        playLandingBoing();
        land.current();
      }
    };
    draw(0);
    const duration = totalTime(plan);
    const run = animate(0, duration, { duration, delay, ease: 'linear', onUpdate: draw });
    return () => run.stop();
  }, [plan, delay]);

  // The figure is hidden for the single frame before it has been measured.
  return (
    <span ref={root} className="absolute inset-0">
      {plan && (
        <>
          <span className="run-floor" style={{ width: plan.distance, bottom: -plan.floor, [from]: 'auto', [from === 'left' ? 'right' : 'left']: '50%', transformOrigin: from, animationDelay: `${Math.max(delay - 0.25, 0)}s`, animationDuration: `${landingTime(plan) + 0.6}s` }} />
          <span ref={shadow} className="run-shadow" style={{ bottom: -plan.floor - plan.height * 0.025, height: plan.height * 0.06 }} />
          {TRAIL.map((_, i) => (
            <span key={i} ref={(el) => void (ghosts.current[i] = el)} className="run-figure" style={{ opacity: 0 }}>{children}</span>
          ))}
          <Dust plan={plan} delay={delay} />
        </>
      )}
      <span ref={figure} className="run-figure" style={plan || reducedMotion ? undefined : { visibility: 'hidden' }}>{children}</span>
    </span>
  );
}

function Dust({ plan, delay }: { plan: RunPlan; delay: number }) {
  const size = plan.height * 0.075;
  const puff = (key: string, x: number, y: number, time: number, dx: number, dy: number, scale: number) => (
    <span
      key={key}
      className="run-dust"
      style={{ width: size * scale, height: size * scale, left: `calc(50% + ${x - (size * scale) / 2}px)`, bottom: -y, animationDelay: `${delay + time}s`, '--dx': `${dx}px`, '--dy': `${dy}px` } as CSSProperties}
    />
  );
  return (
    <>
      {footfalls(plan).flatMap(({ time, x }, step) =>
        [0, 1, 2].map((i) => puff(`${step}-${i}`, x, plan.floor, time, -plan.direction * size * (1.2 + i * 1.3), -size * (0.5 + ((step + i) % 3) * 0.55), 0.7 + ((step * 2 + i) % 3) * 0.3)),
      )}
      {/* The landing throws dust out to both sides of the plinth. */}
      {Array.from({ length: 12 }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        return puff(`land-${i}`, side * plan.height * 0.14, 0, landingTime(plan), side * size * (2 + (i >> 1) * 0.95), -size * (0.4 + (i % 4) * 0.6), 0.8 + (i % 3) * 0.35);
      })}
    </>
  );
}
