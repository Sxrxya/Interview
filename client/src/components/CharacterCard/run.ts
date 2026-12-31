/**
 * A run and leap for a single still image, so it works for any miniature without drawn frames.
 *
 * It follows the usual animation principles: squash and stretch that keeps volume constant, a crouch
 * to announce the jump, stretch while accelerating, and a damped settle after the landing.
 */

export interface RunPlan {
  /** 1 runs in from the left, -1 from the right. */
  direction: 1 | -1;
  /** Pixels from the figure's final position to its off-stage start. */
  distance: number;
  /** Pixels from the final position to where it jumps. */
  takeoff: number;
  /** Pixels from the top of the plinth down to the floor. */
  floor: number;
  /** Height of the figure in pixels. */
  height: number;
  strides: number;
  runTime: number;
}

export interface RunPose {
  x: number;
  y: number;
  rotate: number;
  scaleX: number;
  scaleY: number;
}

const CROUCH = 0.17;
const LEAP = 0.44;
const SETTLE = 0.75;

export const landingTime = (plan: RunPlan) => plan.runTime + CROUCH + LEAP;
export const totalTime = (plan: RunPlan) => landingTime(plan) + SETTLE;

const lerp = (from: number, to: number, t: number) => from + (to - from) * Math.min(Math.max(t, 0), 1);
const easeOut = (t: number) => 1 - (1 - t) ** 2;

/** When and where each foot lands, for the dust. */
export const footfalls = (plan: RunPlan) =>
  Array.from({ length: plan.strides }, (_, i) => {
    const time = ((i + 1) / plan.strides) * plan.runTime;
    return { time, x: runPose(plan, time).x };
  });

export function runPose(plan: RunPlan, time: number): RunPose {
  const { direction, distance, takeoff, floor, height, strides, runTime } = plan;
  const pose = (x: number, y: number, rotate: number, scaleY: number): RunPose => ({
    x: -direction * x, y, rotate: direction * rotate, scaleY, scaleX: 1 / scaleY,
  });
  const t = Math.max(time, 0);

  if (t <= runTime) {
    const progress = t / runTime;
    const stride = progress * strides;
    const hop = Math.abs(Math.sin(Math.PI * stride));
    const foot = Math.floor(stride) % 2 ? -1 : 1;
    // Leans into the run and rocks from one foot to the other.
    return pose(lerp(distance, takeoff, progress), floor - hop * height * 0.12, 12 + foot * 7 * hop, 0.87 + 0.19 * hop ** 0.7);
  }
  if (t <= runTime + CROUCH) {
    const u = easeOut((t - runTime) / CROUCH);
    return pose(takeoff, floor, lerp(12, -11, u), lerp(0.87, 0.7, u));
  }
  const leap = (t - runTime - CROUCH) / LEAP;
  if (leap < 1) {
    const arc = 4 * leap * (1 - leap) * height * 0.36;
    const stretch = leap < 0.22 ? lerp(0.7, 1.2, leap / 0.22) : lerp(1.2, 1.07, (leap - 0.22) / 0.78);
    return pose(lerp(takeoff, 0, leap), lerp(floor, 0, leap) - arc, leap < 0.4 ? lerp(-11, 13, leap / 0.4) : lerp(13, 0, (leap - 0.4) / 0.6), stretch);
  }
  const rest = t - landingTime(plan);
  if (rest >= SETTLE) return { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 };
  const fade = 1 - rest / SETTLE;
  return pose(0, 0, 0, 1 - 0.27 * Math.exp(-5.5 * rest) * Math.cos(20 * rest) * fade);
}
