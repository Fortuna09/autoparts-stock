import express, { type Router } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { errorHandler, notFoundHandler } from './shared/infra/http/error-handler.js';

/** Contrato que todo módulo expõe para a camada HTTP. */
export interface HttpModule {
  basePath: string;
  router: Router;
}

export interface AppOptions {
  corsOrigin: string;
  modules: HttpModule[];
}

export function createApp({ corsOrigin, modules }: AppOptions) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigin.split(',').map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  for (const module of modules) {
    app.use(`/api${module.basePath}`, module.router);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
