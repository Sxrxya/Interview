import { describe, expect, it } from 'vitest';
import { footfalls, landingTime, runPose, totalTime, type RunPlan } from '../../client/src/components/CharacterCard/run.ts';

const plan = (direction: 1 | -1): RunPlan => ({ direction, distance: 700, takeoff: 220, floor: 60, height: 260, strides: 7, runTime: 1.25 });

describe.each([1, -1] as const)('run-in, direction %i', (direction) => {
  const p = plan(direction);
  it('starts off stage and ends exactly at rest on the plinth', () => {
    expect(runPose(p, 0).x).toBe(-direction * 700);
    expect(runPose(p, totalTime(p))).toEqual({ x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 });
  });
  it('always moves forward, keeps its volume and never sinks below the floor', () => {
    let previous = -Infinity;
    for (let t = 0; t <= totalTime(p); t += 1 / 120) {
      const pose = runPose(p, t);
      expect(pose.x * direction).toBeGreaterThanOrEqual(previous - 1e-9);
      expect(pose.scaleX * pose.scaleY).toBeCloseTo(1, 6);
      expect(pose.y).toBeLessThanOrEqual(p.floor + 1e-9);
      previous = pose.x * direction;
    }
  });
  it('touches the floor at every footfall, then clears the plinth', () => {
    for (const { time } of footfalls(p)) expect(runPose(p, time).y).toBeCloseTo(p.floor, 5);
    expect(runPose(p, landingTime(p) - 0.2).y).toBeLessThan(-40);
  });
});
