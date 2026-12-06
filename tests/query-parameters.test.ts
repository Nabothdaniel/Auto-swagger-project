import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';
import type { SwaggerSpec } from '../src';

jest.setTimeout(30000);

describe('query parameters', () => {
  let spec: SwaggerSpec;
  let consoleLog: jest.SpyInstance;

  beforeAll(async () => {
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), { routesDir: './tests/fixtures/query/routes' });
    await swagger.initialize();
    spec = swagger.getSpec() as SwaggerSpec;
  });

  afterAll(() => {
    consoleLog.mockRestore();
  });

  const query = (name: string, required: boolean, schema: unknown) => ({
    name,
    in: 'query',
    required,
    schema,
  });

  it('documents required, optional, literal union, and array properties', () => {
    expect(spec.paths['/products'].get.parameters).toEqual([
      query('page', false, { type: 'number' }),
      query('search', false, { type: 'string' }),
      query('sort', true, {
        oneOf: expect.arrayContaining([
          { type: 'string', enum: ['price'] },
          { type: 'string', enum: ['name'] },
        ]),
      }),
      query('tags', false, { type: 'array', items: { type: 'string' } }),
    ]);
  });

  it('lists query parameters after path parameters', () => {
    expect(spec.paths['/products/{id}'].get.parameters).toEqual([
      { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
      query('fields', false, { type: 'string' }),
    ]);
  });

  it('adds none for a handler without a query type', () => {
    expect(spec.paths['/plain'].get.parameters).toBeUndefined();
  });
});
