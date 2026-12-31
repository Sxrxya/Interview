import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { composeFaces, monogram } from '../../client/src/components/DiceAnimation/faces.ts';
import { hoverPose, restingOrientation, throwPose, THROW_DURATION, type Throw } from '../../client/src/components/DiceAnimation/motion.ts';

const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;
const plan = (face: number): Throw => ({ size: 1.2, rest: [0.5, -0.4], hover: [0, 2, 0], yaw: 0.2, from: 'left', face, delay: 0 });

describe('dice', () => {
  it.each([0, 1, 2, 3, 4, 5])('lands with face %i on top', (face) => {
    const up = new Vector3(...NORMALS[face]!).applyQuaternion(restingOrientation(face, 0.2));
    expect(up.y).toBeCloseTo(1, 5);
    const end = throwPose(plan(face), hoverPose(plan(face), 0.8), THROW_DURATION + 1);
    expect(new Vector3(...NORMALS[face]!).applyQuaternion(end.quaternion).y).toBeCloseTo(1, 5);
    expect(end.position.toArray()).toEqual([expect.closeTo(0.5), expect.closeTo(0.6), expect.closeTo(-0.4)]);
  });
  it('moves continuously and never sinks through the table', () => {
    const p = plan(3);
    const start = hoverPose(p, 0.8);
    let previous = throwPose(p, start, 0);
    expect(previous.position.distanceTo(start.position)).toBeLessThan(1e-6);
    expect(previous.quaternion.angleTo(start.quaternion)).toBeLessThan(1e-3);
    for (let t = 0.002; t < THROW_DURATION + 0.1; t += 0.002) {
      const pose = throwPose(p, start, t);
      expect(pose.position.y).toBeGreaterThanOrEqual(0.6 - 1e-6);
      expect(pose.position.distanceTo(previous.position)).toBeLessThan(0.08);
      expect(pose.quaternion.angleTo(previous.quaternion)).toBeLessThan(0.12);
      previous = pose;
    }
  });
  it('always has a face for the drawn person, however large the pool', () => {
    const pool = Array.from({ length: 11 }, (_, i) => ({ id: `p${i}`, name: `Person ${i}` }));
    for (const { id } of pool) expect(composeFaces(pool, id).some((f) => f.id === id)).toBe(true);
    expect(composeFaces(pool.slice(0, 3)).map((f) => f.id)).toEqual(['p0', 'p1', 'p2', 'p0', 'p1', 'p2']);
    expect(composeFaces([])).toHaveLength(6);
    expect(monogram('mohana priya')).toBe('Mo');
  });
});
