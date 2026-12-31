import { createApp } from './app.ts';
import { readConfig } from './config.ts';

/** Vercel calls this for every /api request. The site itself is served as static files. */
export default createApp(readConfig());
