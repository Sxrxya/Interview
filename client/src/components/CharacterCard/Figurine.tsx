import { useId, type ReactNode } from 'react';
import type { InterviewerRole } from '../../../../shared/contract.ts';

/**
 * Porcelain chess figures that stand in until a real miniature is uploaded.
 * Captains are the crowned pieces, assistants the supporting ones.
 */

type Profile = [y: number, radius: number][];

/** Turns a half-profile into a closed, smooth, symmetrical silhouette, like a lathe. */
function turn(profile: Profile): string {
  const right = profile.map(([y, r]) => [100 + r, y] as const);
  const left = profile.map(([y, r]) => [100 - r, y] as const).reverse();
  const curve = (points: (readonly [number, number])[]) =>
    points
      .slice(1)
      .map(([x, y], i) => {
        const [p0, p1, p3] = [points[Math.max(i - 1, 0)]!, points[i]!, points[Math.min(i + 2, points.length - 1)]!];
        const c = (n: number) => n.toFixed(1);
        return `C${c(p1[0] + (x - p0[0]) / 6)} ${c(p1[1] + (y - p0[1]) / 6)} ${c(x - (p3[0] - p1[0]) / 6)} ${c(y - (p3[1] - p1[1]) / 6)} ${x} ${y}`;
      })
      .join('');
  return `M${right[0]!.join(' ')}${curve(right)}L${left[0]!.join(' ')}${curve(left)}Z`;
}

const FOOT: Profile = [[262, 50], [270, 59], [282, 64], [292, 63], [299, 58]];
const BODY = turn([[128, 21], [150, 22], [180, 26], [212, 34], [240, 46], [254, 54], ...FOOT]);
const SLIM_BODY = turn([[138, 17], [165, 20], [200, 27], [235, 40], [254, 52], ...FOOT]);
const collar = (y: number, r: number) => turn([[y - 7, r - 9], [y - 3, r], [y + 3, r], [y + 7, r - 9]]);

const CROWNED = turn([[60, 34], [72, 30], [94, 23], [112, 20], [128, 21]]);

const HEADS: Record<InterviewerRole, ((fill: string) => ReactNode)[]> = {
  Captain: [
    // King: flared crown with an orb and cross
    (fill) => (
      <>
        <path d="M96 4h8v9h9v8h-9v13h-8V21h-9v-8h9z" fill={fill} />
        <path d={turn([[34, 6], [40, 17], [50, 27], [60, 34]])} fill={fill} />
        <path d={CROWNED} fill={fill} />
      </>
    ),
    // Queen: pearled coronet
    (fill) => (
      <>
        <path d="M62 34 74 78h52l12-44-19 25-19-33-19 33z" fill={fill} strokeLinejoin="round" />
        {[[62, 32], [100, 22], [138, 32]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill={fill} />)}
        <path d={turn([[72, 28], [84, 27], [104, 21], [128, 21]])} fill={fill} />
      </>
    ),
    // Emperor: domed crown
    (fill) => (
      <>
        <circle cx="100" cy="16" r="9" fill={fill} />
        <path d={turn([[23, 5], [32, 24], [48, 35], [62, 33], [72, 25]])} fill={fill} />
        <path d="M100 24v46M80 32q-9 20 5 39M120 32q9 20-5 39" fill="none" stroke="#7d1128" strokeOpacity=".28" strokeWidth="2.5" />
        <path d={turn([[70, 32], [77, 33], [84, 27], [106, 20], [128, 21]])} fill={fill} />
      </>
    ),
  ],
  Assistant: [
    // Pawn
    (fill) => <circle cx="100" cy="96" r="34" fill={fill} />,
    // Bishop: mitre with a slit
    (fill) => (
      <>
        <circle cx="100" cy="49" r="8" fill={fill} />
        <path d={turn([[55, 3], [70, 17], [92, 29], [110, 27], [128, 16]])} fill={fill} />
        <path d="m104 76 16 22" stroke="#26343f" strokeOpacity=".45" strokeWidth="5" strokeLinecap="round" />
      </>
    ),
    // Rook: turret
    (fill) => (
      <>
        <path d="M66 62h16v13h10V62h16v13h10V62h16v32l-9 11H75l-9-11z" fill={fill} />
        <path d={turn([[102, 26], [116, 21], [130, 18]])} fill={fill} />
      </>
    ),
    // Attendant: tall finial
    (fill) => (
      <>
        <circle cx="100" cy="58" r="13" fill={fill} />
        <path d={turn([[70, 9], [80, 27], [96, 33], [112, 27], [128, 16]])} fill={fill} />
      </>
    ),
  ],
};

export function Figurine({ role, variant }: { role: InterviewerRole; variant: number }) {
  const id = useId();
  const heads = HEADS[role];
  const captain = role === 'Captain';
  const fill = `url(#${id}p)`;
  return (
    <svg viewBox="0 0 200 291" className="size-full overflow-visible" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}p`} gradientUnits="userSpaceOnUse" x1="42" x2="162" y1="0" y2="14">
          <stop offset="0" stopColor="#b79f94" />
          <stop offset=".24" stopColor="#f4ebe2" />
          <stop offset=".4" stopColor="#fffefb" />
          <stop offset=".62" stopColor="#e6d7cb" />
          <stop offset=".86" stopColor="#a88b81" />
          <stop offset="1" stopColor="#8d6f68" />
        </linearGradient>
      </defs>
      <g>
        {heads[variant % heads.length]!(fill)}
        <path d={captain ? BODY : SLIM_BODY} fill={fill} />
        <path d={collar(captain ? 128 : 136, captain ? 39 : 33)} fill={fill} />
        <path d={collar(captain ? 143 : 149, captain ? 31 : 26)} fill={fill} />
        <path d={collar(258, 58)} fill={fill} />
        {/* Contact shading under each ring */}
        <g fill="#4a2029" opacity=".16">
          <path d={turn([[captain ? 149 : 155, 21], [captain ? 156 : 162, 21]])} />
          <path d={turn([[264, 47], [269, 52]])} />
        </g>
      </g>
    </svg>
  );
}
