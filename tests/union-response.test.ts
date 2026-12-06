import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';
import type { SwaggerSpec } from '../src';

jest.setTimeout(30000);

const user = { $ref: '#/components/schemas/User' };
const error = { $ref: '#/components/schemas/ErrorBody' };

describe('union responses', () => {
  let spec: SwaggerSpec;
  let consoleLog: jest.SpyInstance;

  beforeAll(async () => {
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), {
      routesDir: './tests/fixtures/union-response/routes',
    });
    await swagger.initialize();
    spec = swagger.getSpec() as SwaggerSpec;
  });

  afterAll(() => {
    consoleLog.mockRestore();
  });

  const schemas = (path: string, method: string) =>
    Object.fromEntries(
      Object.entries<any>(spec.paths[path][method].responses).map(([code, response]) => [
        code,
        response.content?.['application/json'].schema,
      ])
    );

  it('documents each member under the status that sends it', () => {
    expect(schemas('/users/{id}', 'get')).toEqual({ 200: user, 404: error });
    expect(schemas('/users', 'post')).toEqual({ 201: user, 400: error });
  });

  it.each([
    ['/detached', 'put'],
    ['/helper', 'get'],
  ])('keeps the union when %s hides where a member is sent', (path, method) => {
    const responses = schemas(path, method);
    expect(responses['200']).toEqual({ oneOf: expect.arrayContaining([user, error]) });
    Object.entries(responses)
      .filter(([code]) => code !== '200')
      .forEach(([, schema]) => expect(schema).toBeUndefined());
  });
});
