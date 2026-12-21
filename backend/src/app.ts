import express, { type Router } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createApiDocsRouter } from './shared/infra/http/api-docs/api-docs-router.js';
import { buildOpenApiDocument } from './shared/infra/http/api-docs/openapi-document.js';
import type { ModuleDocs } from './shared/infra/http/api-docs/route-docs.js';
import { errorHandler, notFoundHandler } from './shared/infra/http/error-handler.js';

/** Contrato que todo módulo expõe para a camada HTTP. */
export interface HttpModule {
  basePath: string;
  router: Router;
  /** Obrigatório: toda rota aparece no Swagger (um teste confere rota por rota). */
  docs: ModuleDocs;
}

export interface AppOptions {
  corsOrigin: string;
  /** Proxies reversos à frente da API (ex.: Netlify + Render = 2). Usado pelo rate limit. */
  trustProxyHops?: number;
  /** Publica o Swagger em /api/docs (padrão: sim). */
  apiDocs?: boolean;
  modules: HttpModule[];
}

export function createApp({ corsOrigin, trustProxyHops = 0, apiDocs = true, modules }: AppOptions) {
  const app = express();
  if (trustProxyHops > 0) {
    // Atrás de proxies, o IP real do cliente vem do X-Forwarded-For (o rate limit do login depende disso).
    app.set('trust proxy', trustProxyHops);
  }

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

  if (apiDocs) {
    app.use('/api', createApiDocsRouter(buildOpenApiDocument(modules)));
  }

  for (const module of modules) {
    app.use(`/api${module.basePath}`, module.router);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
