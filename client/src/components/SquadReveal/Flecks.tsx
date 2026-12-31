import { motion } from 'motion/react';
import { useMemo } from 'react';

const COLORS = ['#f7f3ef', '#f7f3ef', '#c98a97', '#8fa3b1'];

/** A single slow fall of paper flecks behind the squad. */
export function Flecks({ count = 34 }: { count?: number }) {
  const flecks = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: `${Math.random() * 100}%`,
        width: 4 + Math.random() * 6,
        height: 8 + Math.random() * 9,
        color: COLORS[i % COLORS.length],
        delay: 2.2 + Math.random() * 1.3,
        duration: 3.4 + Math.random() * 2.6,
        drift: (Math.random() - 0.5) * 140,
        turn: 300 + Math.random() * 600,
      })),
    [count],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden" aria-hidden="true">
      {flecks.map((f, i) => (
        <motion.span
          key={i}
          className="absolute -top-6"
          style={{ left: f.left, width: f.width, height: f.height, background: f.color }}
          initial={{ y: 0, opacity: 0 }}
          animate={{ y: '105cqh', x: [0, f.drift, f.drift * 0.4], rotateX: f.turn, rotateZ: f.turn / 2, opacity: [0, 0.9, 0.9, 0] }}
          transition={{ delay: f.delay, duration: f.duration, ease: 'linear' }}
        />
      ))}
    </div>
  );
}
