import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';
import type { SwaggerSpec } from '../src';

jest.setTimeout(30000);

async function generate(options: Record<string, unknown> = {}): Promise<SwaggerSpec> {
  const swagger = new AutoSwagger(express(), {
    routesDir: './tests/fixtures/request-body/routes',
    ...options,
  });
  await swagger.initialize();
  return swagger.getSpec() as SwaggerSpec;
}

const operation = (spec: SwaggerSpec, path: string): any => Object.values(spec.paths[path])[0];

describe('request body detection', () => {
  let spec: SwaggerSpec;
  let syntaxOnly: SwaggerSpec;
  let consoleLog: jest.SpyInstance;

  beforeAll(async () => {
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    spec = await generate();
    syntaxOnly = await generate({ inferHandlerTypes: false });
  });

  afterAll(() => {
    consoleLog.mockRestore();
  });

  it.each([
    '/inline',
    '/no-params',
    '/imported',
    '/method/{id}',
    '/read-others/{id}',
    '/destructured/{id}',
    '/guarded',
    '/never',
  ])('omits the request body when no handler on %s reads it', (path) => {
    expect(operation(spec, path)).not.toHaveProperty('requestBody');
  });

  it.each([
    '/reads',
    '/destructures-body',
    '/rest',
    '/bracket',
    '/passes-request',
    '/streams',
    '/imported-reads',
    '/validated',
    '/wrapped',
    '/typed',
    '/reports',
  ])('keeps the request body on %s', (path) => {
    expect(operation(spec, path)).toHaveProperty('requestBody');
  });

  it('only judges inline handlers without handler type inference', () => {
    expect(operation(syntaxOnly, '/inline')).not.toHaveProperty('requestBody');
    expect(operation(syntaxOnly, '/imported')).toHaveProperty('requestBody');
    expect(operation(syntaxOnly, '/guarded')).toHaveProperty('requestBody');
  });
});
