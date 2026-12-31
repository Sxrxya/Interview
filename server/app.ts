import { existsSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { AppConfig } from '../shared/contract.ts';
import type { Config } from './config.ts';
import { requireAppHeader } from './middleware/app-header.ts';
import { errorHandler, notFound } from './middleware/errors.ts';
import { interviewerRoutes } from './routes/interviewers.routes.ts';
import { interviewRoutes } from './routes/interviews.routes.ts';
import { InterviewService } from './services/interview.service.ts';
import { RosterService } from './services/roster.service.ts';
import { TeableService } from './services/teable.service.ts';
import type { RandomIndex } from './utils/randomizer.ts';

export function createApp(config: Config, options: { random?: RandomIndex; clientDir?: string } = {}) {
  const teable = new TeableService(config.teable, config.missingTeable);
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'upgrade-insecure-requests': null,
        },
      },
    }),
  );

  const api = express.Router();
  api.use(cors({ origin: config.allowedOrigins }));
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(requireAppHeader, express.json({ limit: '50kb' }));
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok', teableConfigured: config.missingTeable.length === 0 });
  });
  api.get('/config', (_req, res) => {
    res.json({ timezone: config.timezone } satisfies AppConfig);
  });
  api.use('/interviewers', interviewerRoutes(new RosterService(teable)));
  api.use('/interviews', interviewRoutes(new InterviewService(teable, config.teable.token, options.random)));
  api.use(notFound);
  app.use('/api', api);

  const clientDir = options.clientDir ?? path.resolve(process.cwd(), 'client/dist');
  if (existsSync(path.join(clientDir, 'index.html'))) {
    app.use('/build', express.static(path.join(clientDir, 'build'), { immutable: true, maxAge: '1y', fallthrough: true }));
    app.use(express.static(clientDir, { index: false }));
    app.get('/{*path}', (_req, res) => {
      res.set('Cache-Control', 'no-cache').sendFile(path.join(clientDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
