import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { request as httpRequest } from 'node:http';
import { dirname, resolve } from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';

const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Optional `/api` proxy to the storefront gateway, e.g. API_PROXY_TARGET=http://localhost:3001.
 * Leave unset when a reverse proxy (ingress, nginx) routes `/api` in front of this server.
 * Responses are passed through untouched: redirects are not followed and Set-Cookie is kept.
 */
const apiProxyTarget = process.env['API_PROXY_TARGET'];

if (apiProxyTarget) {
  const target = new URL(apiProxyTarget);

  if (target.protocol !== 'http:') {
    throw new Error('API_PROXY_TARGET must be an http:// URL');
  }

  app.use('/api', (req, res) => {
    const upstream = httpRequest(
      {
        hostname: target.hostname,
        port: target.port,
        method: req.method,
        path: req.originalUrl,
        headers: req.headers,
      },
      (upstreamResponse) => {
        res.writeHead(
          upstreamResponse.statusCode ?? 502,
          upstreamResponse.headers,
        );
        // pipeline (unlike pipe) handles an upstream reset mid-body instead of crashing the process.
        pipeline(upstreamResponse, res, () => undefined);
      },
    );

    upstream.on('error', () => {
      if (res.headersSent || res.destroyed) {
        res.destroy();
      } else {
        res.status(502).end();
      }
    });

    res.on('close', () => upstream.destroy());

    req.pipe(upstream);
  });
}

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;

  app.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
