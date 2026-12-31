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

const CROUCH = 0.22;
const LEAP = 0.46;
const SETTLE = 0.85;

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
    // Frantic cartoon sprint: deep bobblehead lean, exaggerated wobble, and rubber-hose squash & stretch.
    return pose(
      lerp(distance, takeoff, progress),
      floor - hop * height * 0.18,
      16 + foot * 13 * hop,
      0.79 + 0.28 * hop ** 0.65,
    );
  }
  if (t <= runTime + CROUCH) {
    const u = easeOut((t - runTime) / CROUCH);
    // Dramatic spring-loaded anticipation crouch before blasting off.
    return pose(takeoff, floor, lerp(16, -18, u), lerp(0.79, 0.58, u));
  }
  const leap = (t - runTime - CROUCH) / LEAP;
  if (leap < 1) {
    // High comedic soaring arc with a mid-air Superman tilt and bracing before impact.
    const arc = 4 * leap * (1 - leap) * height * 0.48;
    const stretch = leap < 0.22 ? lerp(0.58, 1.28, leap / 0.22) : lerp(1.28, 1.09, (leap - 0.22) / 0.78);
    const tilt = leap < 0.35 ? lerp(-18, 22, leap / 0.35) : leap < 0.78 ? lerp(22, -7, (leap - 0.35) / 0.43) : lerp(-7, 0, (leap - 0.78) / 0.22);
    return pose(lerp(takeoff, 0, leap), lerp(floor, 0, leap) - arc, tilt, stretch);
  }
  const rest = t - landingTime(plan);
  if (rest >= SETTLE - 1e-9) return { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 };
  const fade = 1 - rest / SETTLE;
  // Slapstick jelly-boing settle with a tiny celebratory side-wobble.
  const wobble = 6 * Math.exp(-5.2 * rest) * Math.sin(18 * rest) * fade;
  return pose(0, 0, wobble, 1 - 0.34 * Math.exp(-5.0 * rest) * Math.cos(22 * rest) * fade);
}
