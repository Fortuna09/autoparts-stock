import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { Router } from 'express';
import type { OpenApiDocument } from './openapi-document.js';

/** Arquivos do pacote `swagger-ui-dist` usados pela página (também listados no `vercel.json`). */
const UI_FILES = ['swagger-ui.css', 'swagger-ui-bundle.js'] as const;
const UI_DIR = dirname(createRequire(import.meta.url).resolve('swagger-ui-dist/package.json'));

const PAGE = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AutoParts API</title>
  <link rel="stylesheet" href="/api/docs/swagger-ui.css">
  <!-- Sem o botão Authorize: a sessão é um cookie httpOnly, que não dá para preencher à mão. -->
  <style>.swagger-ui .scheme-container { display: none; }</style>
</head>
<body style="margin: 0">
  <div id="swagger-ui"></div>
  <script src="/api/docs/swagger-ui-bundle.js"></script>
  <script src="/api/docs/init.js"></script>
</body>
</html>
`;

// Script em arquivo próprio: a CSP do helmet bloqueia scripts escritos dentro do HTML.
// validatorUrl desligado: por padrão o Swagger UI envia a URL da API para um validador externo.
const INIT_SCRIPT = `SwaggerUIBundle({
  url: '/api/openapi.json',
  dom_id: '#swagger-ui',
  deepLinking: true,
  docExpansion: 'none',
  defaultModelsExpandDepth: 0,
  displayRequestDuration: true,
  filter: true,
  validatorUrl: null,
});
`;

/** Swagger UI em `/api/docs` e o documento em `/api/openapi.json` (para importar no Postman, por exemplo). */
export function createApiDocsRouter(document: OpenApiDocument): Router {
  const router = Router();

  router.get('/openapi.json', (_req, res) => {
    res.json(document);
  });
  router.get('/docs', (_req, res) => {
    res.type('html').send(PAGE);
  });
  router.get('/docs/init.js', (_req, res) => {
    res.type('js').send(INIT_SCRIPT);
  });
  for (const file of UI_FILES) {
    router.get(`/docs/${file}`, (_req, res) => {
      res.sendFile(join(UI_DIR, file), { maxAge: '1d' });
    });
  }

  return router;
}
