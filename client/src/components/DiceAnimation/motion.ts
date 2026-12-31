import { Matrix4, Quaternion, Vector3 } from 'three';

/**
 * Dice choreography. The server has already drawn the squad: each die is told which face must end up
 * on top and simply plays a believable tumble that finishes there.
 */

export interface Throw {
  size: number;
  /** Where the die comes to rest, as [x, z] on the table. */
  rest: [number, number];
  /** Where it hangs while the server is drawing. */
  hover: [number, number, number];
  /** Resting turn about the vertical axis, in radians. */
  yaw: number;
  /** Direction of travel along the die's own horizontal axis. */
  from: 'left' | 'right' | 'front';
  /** Index of the face to land on: +x, -x, +y, -y, +z, -z. */
  face: number;
  delay: number;
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

/** Outward normal and texture-up direction for each face of a three.js box. */
const FACES: [normal: Vector3, up: Vector3][] = [
  [X, Y],
  [X.clone().negate(), Y],
  [Y, Z.clone().negate()],
  [Y.clone().negate(), Z],
  [Z, Y],
  [Z.clone().negate(), Y],
];

/** Orientation with `face` on top and its lettering upright for a viewer standing at +z. */
export function restingOrientation(face: number, yaw: number): Quaternion {
  const [normal, up] = FACES[face]!;
  const source = new Matrix4().makeBasis(up.clone().cross(normal), up, normal);
  const target = new Matrix4().makeBasis(X, Z.clone().negate(), Y);
  const turn = new Quaternion().setFromRotationMatrix(target.multiply(source.transpose()));
  return new Quaternion().setFromAxisAngle(Y, yaw).multiply(turn);
}

/** Distance from the die's centre to its lowest corner, so it never sinks into the table. */
function support(q: Quaternion, size: number): number {
  const lift = [X, Y, Z].reduce((sum, axis) => sum + Math.abs(axis.clone().applyQuaternion(q).y), 0);
  return (size / 2) * lift;
}

/** Segments between impacts: duration (s), bounce height, and spin/travel remaining at the end. */
const BOUNCES = [
  { duration: 0.46, height: 1.25, spin: Math.PI, travel: 1.35 },
  { duration: 0.32, height: 0.38, spin: Math.PI / 2, travel: 1 },
  { duration: 0.3, height: 0, spin: 0, travel: 0 },
];
const FALL = 0.44;
const FIRST_IMPACT = { spin: Math.PI * 2.5, travel: 1.75 };

export const THROW_DURATION = FALL + BOUNCES.reduce((sum, b) => sum + b.duration, 0);

export interface Pose {
  position: Vector3;
  quaternion: Quaternion;
}

export function hoverPose(plan: Throw, time: number): Pose {
  const enter = 1 - (1 - Math.min(time / 0.55, 1)) ** 3;
  const [x, y, z] = plan.hover;
  const spin = time * 5.2 + plan.delay * 9;
  return {
    position: new Vector3(x, y * enter - 5 * (1 - enter) + Math.sin(time * 3 + plan.rest[0]) * 0.08, z + 4 * (1 - enter)),
    quaternion: new Quaternion().setFromAxisAngle(new Vector3(0.6, 1, 0.35).normalize(), spin),
  };
}

/** Pose `time` seconds after release. `start` is where the die was hanging at that moment. */
export function throwPose(plan: Throw, start: Pose, time: number): Pose {
  const final = restingOrientation(plan.face, plan.yaw);
  const heading = { left: X, right: X.clone().negate(), front: Z.clone().negate() }[plan.from].clone().applyAxisAngle(Y, plan.yaw);
  const axis = new Vector3().crossVectors(Y, heading); // A die rolling along `heading` turns about this.

  const at = (spin: number, travel: number, height: number): Pose => {
    const quaternion = new Quaternion().setFromAxisAngle(axis, -spin).multiply(final);
    return {
      quaternion,
      position: new Vector3(plan.rest[0], 0, plan.rest[1])
        .addScaledVector(heading, -travel * plan.size)
        .setY(support(quaternion, plan.size) + height),
    };
  };

  const t = Math.max(time, 0);
  if (t < FALL) {
    // Free fall from the hover, with one extra full turn blended into the first impact.
    const u = t / FALL;
    const impact = at(FIRST_IMPACT.spin, FIRST_IMPACT.travel, 0);
    const delta = impact.quaternion.clone().multiply(start.quaternion.clone().invert());
    if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
    const angle = 2 * Math.acos(Math.min(delta.w, 1));
    const spinAxis = angle > 1e-3 ? new Vector3(delta.x, delta.y, delta.z).normalize() : axis.clone();
    const position = start.position.clone().lerp(impact.position, u);
    position.y = start.position.y + (impact.position.y - start.position.y) * u * u;
    return {
      position,
      quaternion: new Quaternion().setFromAxisAngle(spinAxis, (angle + Math.PI * 2) * u).multiply(start.quaternion),
    };
  }

  let elapsed = t - FALL;
  let from: { spin: number; travel: number } = FIRST_IMPACT;
  for (const [i, bounce] of BOUNCES.entries()) {
    if (elapsed < bounce.duration) {
      const linear = elapsed / bounce.duration;
      // Airborne spin is constant; only the final quarter-roll, in contact with the table, eases to rest.
      const u = i === BOUNCES.length - 1 ? 1 - (1 - linear) ** 2 : linear;
      return at(from.spin + (bounce.spin - from.spin) * u, from.travel + (bounce.travel - from.travel) * u, bounce.height * 4 * linear * (1 - linear));
    }
    elapsed -= bounce.duration;
    from = bounce;
  }
  return at(0, 0, 0);
}
