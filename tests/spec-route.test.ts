import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import { AutoSwagger, AutoSwaggerError } from '../src';
import type { AutoSwaggerOptions } from '../src';

// The first scan loads the Express type definitions, which can exceed the default
jest.setTimeout(30000);

async function get(app: express.Express, url: string) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}${url}`);
    return {
      status: response.status,
      type: response.headers.get('content-type') ?? '',
      body: await response.text(),
    };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function start(options: AutoSwaggerOptions = {}, app = express()) {
  const swagger = new AutoSwagger(app, { routesDir: './routes', ...options });
  await swagger.initialize();
  return { app, swagger };
}

describe('JSON specification route', () => {
  let consoleLog: jest.SpyInstance;

  beforeAll(() => {
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterAll(() => {
    consoleLog.mockRestore();
  });

  it.each([
    [undefined, '/docs/openapi.json'],
    ['/api-docs', '/api-docs/openapi.json'],
    ['/api-docs/', '/api-docs/openapi.json'],
    ['/', '/openapi.json'],
  ])('serves the document below docsRoute %s', async (docsRoute, url) => {
    const { app, swagger } = await start({ docsRoute });
    const response = await get(app, url);

    expect(response.status).toBe(200);
    expect(response.type).toContain('application/json');
    expect(JSON.parse(response.body)).toEqual(swagger.getSpec());
  });

  it('serves the document at a custom specRoute', async () => {
    const { app, swagger } = await start({ specRoute: '/openapi.json' });

    expect(JSON.parse((await get(app, '/openapi.json')).body)).toEqual(swagger.getSpec());
  });

  it('can be disabled', async () => {
    const { app } = await start({ specRoute: false });

    // Swagger UI answers every other path below docsRoute with its HTML page
    expect((await get(app, '/docs/openapi.json')).type).toContain('text/html');
  });

  it('keeps Swagger UI working', async () => {
    const { app } = await start();
    const response = await get(app, '/docs/');

    expect(response.status).toBe(200);
    expect(response.type).toContain('text/html');
  });

  it('stays behind middleware that protects docsRoute', async () => {
    const app = express();
    app.use('/docs', (_req, res) => {
      res.sendStatus(401);
    });
    await start({}, app);

    expect((await get(app, '/docs/openapi.json')).status).toBe(401);
  });

  it('returns the latest document after a refresh', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-route-'));
    const file = path.join(dir, 'itemRoutes.ts');
    const source = (route: string) =>
      `import { Router } from 'express';\nconst router = Router();\n` +
      `router.get('${route}', (_req, res) => res.json({}));\nexport default router;\n`;

    try {
      fs.writeFileSync(file, source('/before'));
      const { app, swagger } = await start({ routesDir: dir });
      fs.writeFileSync(file, source('/after'));
      await swagger.refresh();

      const spec = JSON.parse((await get(app, '/docs/openapi.json')).body);
      expect(Object.keys(spec.paths)).toEqual(['/after']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects an empty specRoute', () => {
    expect(() => new AutoSwagger(express(), { specRoute: '' })).toThrow(AutoSwaggerError);
  });
});
