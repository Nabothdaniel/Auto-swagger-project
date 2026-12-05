import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';
import type { SwaggerSpec } from '../src';

describe('naming conventions with detected status codes', () => {
  let spec: SwaggerSpec;
  let consoleLog: jest.SpyInstance;

  beforeAll(async () => {
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), {
      routesDir: './tests/fixtures/convention-status/routes',
    });
    await swagger.initialize();
    spec = swagger.getSpec() as SwaggerSpec;
  });

  afterAll(() => {
    consoleLog.mockRestore();
  });

  const schemaOf = (response: any) => response.content['application/json'].schema;

  it('links the response interface to a 201 when there is no 200', () => {
    const responses = spec.paths['/orders'].post.responses;
    expect(Object.keys(responses)).toEqual(['201']);
    expect(schemaOf(responses['201'])).toEqual({
      $ref: '#/components/schemas/CreateOrderResponse',
    });
  });

  it('links every successful response and leaves errors without content', () => {
    const responses = spec.paths['/orders/{id}'].put.responses;
    const reference = { $ref: '#/components/schemas/UpdateOrderResponse' };
    expect(schemaOf(responses['200'])).toEqual(reference);
    expect(schemaOf(responses['201'])).toEqual(reference);
    expect(responses['400']).toEqual({ description: 'Bad Request' });
  });

  it('adds no content to a 204', () => {
    expect(spec.paths['/orders/{id}'].delete.responses).toEqual({
      204: { description: 'No Content' },
    });
  });
});
