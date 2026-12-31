import { CanvasTexture, SRGBColorSpace } from 'three';

export interface DieFace {
  id: string;
  label: string;
}

/** Two letters are enough to tell colleagues apart on a die: "Pr", "Th", "Aj". */
export const monogram = (name: string) => {
  const [first = '', second = ''] = Array.from(name.trim());
  return first.toLocaleUpperCase('en') + second.toLocaleLowerCase('en');
};

/**
 * Chooses who appears on the six faces. The drawn person is always included, everyone else in the
 * pool fills the remaining faces, and small pools repeat. This is decoration: it never picks anyone.
 */
export function composeFaces(pool: { id: string; name: string }[], drawnId?: string): DieFace[] {
  const drawn = pool.find((p) => p.id === drawnId);
  const visible = drawn && pool.indexOf(drawn) >= 6 ? [drawn, ...pool.filter((p) => p !== drawn)] : pool;
  if (visible.length === 0) return Array.from({ length: 6 }, () => ({ id: '', label: 'V' }));
  return Array.from({ length: 6 }, (_, i) => {
    const person = visible[i % Math.min(visible.length, 6)]!;
    return { id: person.id, label: monogram(person.name) };
  });
}

/** One canvas serves as both colour and engraving depth. */
export function faceTextures(label: string, base: string, letter: string) {
  const draw = (background: string, ink: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "700 138px 'Cormorant Garamond Variable', Georgia, serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // Wide pairs such as "Mo" shrink to stay inside the ring.
    ctx.font = ctx.font.replace('138px', `${Math.min(138, Math.floor((138 * 142) / ctx.measureText(label).width))}px`);
    const box = ctx.measureText(label);
    ctx.fillText(label, 128, 128 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
    const texture = new CanvasTexture(canvas);
    texture.anisotropy = 8;
    return texture;
  };
  const map = draw(base, letter);
  map.colorSpace = SRGBColorSpace;
  return { map, bumpMap: draw('#fff', '#000') };
}
