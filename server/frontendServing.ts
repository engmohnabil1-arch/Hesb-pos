// Frontend serving: Vite dev middleware (dev) or dist/ static + SPA fallbacks (prod).
// Extracted verbatim from server.ts (Phase 7, step 28). Returns the active Vite
// server (dev only) so graceful shutdown can close it. Public-key injection into
// served HTML is injected because the resolver stays wired in server.ts.
import type { Express, Request, Response, NextFunction } from 'express';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { isPrivateOrLoopbackAddress } from './hardwareRoutes.ts';
// PACKAGING (desktop build): vite is a development-only dependency. A static import here made the
// packaged server require it at boot; the type-only reference below is erased at build time and
// the real module is loaded lazily inside the `!IS_PROD` branch.
export type ViteServerHandle = import('vite').ViteDevServer;

const loadVite = () => import('vite');

function shouldExposeHardwareToken(req: Request): boolean {
  return (
    process.env.HESBA_ALLOW_REMOTE_HARDWARE === '1' ||
    isPrivateOrLoopbackAddress(req.socket?.remoteAddress)
  );
}

export function registerFrontendServing(
  app: Express,
  deps: {
    rootDir: string;
    isProd: boolean;
    injectPublicKeyIntoHtml: (
      html: string,
      options?: { includeHardwareToken?: boolean },
    ) => string;
  },
): ViteServerHandle | null {
  const __dirname = deps.rootDir;
  const IS_PROD = deps.isProd;
  const injectPublicKeyIntoHtml = deps.injectPublicKeyIntoHtml;

// 4. FRONTEND STATIC / VITE MIDDLEWARE
let activeViteServer: import('vite').ViteDevServer | null = null;
if (!IS_PROD) {
  const vitePromise = loadVite()
    .then(({ createServer }) =>
      createServer({
        root: __dirname,
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: 'mpa',
      })
    )
    .then((vite) => {
      activeViteServer = vite;
      return vite;
    });

  vitePromise.catch((err) => {
    console.error('[Hesba Server] Fatal Vite startup error:', err);
    process.exit(1);
  });

  app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const vite = await vitePromise;
      const result = await vite.transformRequest('/@vite/client');
      if (!result || !result.code) {
        next();
        return;
      }
      const safeCode = result.code
        .replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled */'
        )
        .replace(
          'setupForwardConsoleHandler(transport, forwardConsole);',
          '/* ForwardConsole disabled */'
        )
        .replaceAll(
          'else throw new SendBeforeConnectError("send was called before connect");',
          'else return;'
        )
        .replaceAll(
          'else throw new SendBeforeConnectError("invoke was called before connect");',
          'else return;'
        );
      res
        .status(200)
        .setHeader('Content-Type', 'application/javascript; charset=utf-8')
        .end(safeCode);
    } catch {
      next();
    }
  });

  app.get(['/', '/index.html'], async (req: Request, res: Response, next: NextFunction) => {
    try {
      const vite = await vitePromise;
      const htmlPath = path.resolve(__dirname, 'index.html');
      const raw = fs.readFileSync(htmlPath, 'utf8');
      const transformed = await vite.transformIndexHtml('/index.html', raw);
      res
        .status(200)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .end(
          injectPublicKeyIntoHtml(transformed, {
            includeHardwareToken: shouldExposeHardwareToken(req),
          }),
        );
    } catch (e) {
      next(e);
    }
  });

  app.get('/owner-drive-sync', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const vite = await vitePromise;
      const htmlPath = path.resolve(__dirname, 'owner-drive-sync.html');
      const raw = fs.readFileSync(htmlPath, 'utf8');
      const transformed = await vite.transformIndexHtml('/owner-drive-sync.html', raw);
      res
        .status(200)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .end(
          injectPublicKeyIntoHtml(transformed, {
            includeHardwareToken: shouldExposeHardwareToken(req),
          }),
        );
    } catch (e) {
      next(e);
    }
  });

  app.get('/preview-erp', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const vite = await vitePromise;
      const htmlPath = path.resolve(__dirname, 'erp-core.html');
      const raw = fs.readFileSync(htmlPath, 'utf8');
      const transformed = await vite.transformIndexHtml('/erp-core.html', raw);
      res
        .status(200)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .end(
          injectPublicKeyIntoHtml(transformed, {
            includeHardwareToken: shouldExposeHardwareToken(req),
          }),
        );
    } catch (e) {
      next(e);
    }
  });

  app.get(['/app', '/app/'], async (req: Request, res: Response, next: NextFunction) => {
    try {
      const vite = await vitePromise;
      const htmlPath = path.resolve(__dirname, 'app.html');
      const raw = fs.readFileSync(htmlPath, 'utf8');
      const transformed = await vite.transformIndexHtml('/app.html', raw);
      const cleanHtml = injectPublicKeyIntoHtml(
        transformed.replace('<link rel="manifest" href="/manifest.webmanifest">', ''),
        { includeHardwareToken: shouldExposeHardwareToken(req) },
      );
      res
        .status(200)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .end(cleanHtml);
    } catch (e) {
      next(e);
    }
  });

  app.get('/owner-vault', (_req: Request, res: Response) => {
    res.status(404).type('text/plain').send('Not Found');
  });

  app.use(async (req: Request, res: Response, next: NextFunction) => {
    try {
      const vite = await vitePromise;
      vite.middlewares(req, res, next);
    } catch (e) {
      next(e);
    }
  });
} else {
  const distDir = path.resolve(__dirname, 'dist');
  app.get(['/', '/index.html'], (req: Request, res: Response) => {
    const indexFile = path.join(distDir, 'index.html');
    if (fs.existsSync(indexFile)) {
      const html = injectPublicKeyIntoHtml(fs.readFileSync(indexFile, 'utf8'), {
        includeHardwareToken: shouldExposeHardwareToken(req),
      });
      res
        .status(200)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(html);
      return;
    }
    res.status(404).type('text/plain').send('Not Found');
  });

  app.get(['/app', '/app/'], (req: Request, res: Response) => {
    const appFile = path.join(distDir, 'app.html');
    if (fs.existsSync(appFile)) {
      const html = injectPublicKeyIntoHtml(fs.readFileSync(appFile, 'utf8'), {
        includeHardwareToken: shouldExposeHardwareToken(req),
      });
      res
        .status(200)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(html);
      return;
    }
    res.status(404).type('text/plain').send('Not Found');
  });

  app.use(
    express.static(distDir, {
      index: false,
      extensions: ['html'],
    })
  );

  app.get('*', (req: Request, res: Response) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ ok: false, error: 'Endpoint not found' });
      return;
    }
    const indexFile = path.join(distDir, 'index.html');
    if (fs.existsSync(indexFile)) {
      const html = injectPublicKeyIntoHtml(fs.readFileSync(indexFile, 'utf8'), {
        includeHardwareToken: shouldExposeHardwareToken(req),
      });
      res
        .status(200)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(html);
      return;
    }
    res.status(404).type('text/plain').send('Not Found');
  });
}

  return activeViteServer;
}