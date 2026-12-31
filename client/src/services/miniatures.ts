import { slug } from './slug.ts';

export interface Miniature {
  url: string;
  /** JPEGs have no transparency, so they are framed as a portrait instead of standing on the plinth. */
  opaque: boolean;
}

// Collected at build time, so nobody without an image causes a failed request.
const files = import.meta.glob<string>('../assets/miniatures/*.{png,webp,jpg,jpeg,PNG,WEBP,JPG,JPEG}', { eager: true, query: '?url', import: 'default' });

const byName = new Map<string, Miniature>(
  Object.entries(files).map(([path, url]) => {
    const [, stem = '', extension = ''] = /([^/]+)\.(\w+)$/.exec(path) ?? [];
    return [slug(stem), { url, opaque: /^jpe?g$/i.test(extension) }];
  }),
);

export const findMiniature = (name: string) => byName.get(slug(name));
