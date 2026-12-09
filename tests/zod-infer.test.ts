import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';

jest.setTimeout(60000);

describe('zod inferred types', () => {
  let spec: any;
  let consoleLog: jest.SpyInstance;

  beforeAll(async () => {
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), { routesDir: './tests/fixtures/zod/routes' });
    await swagger.initialize();
    spec = swagger.getSpec();
  });

  afterAll(() => {
    consoleLog.mockRestore();
  });

  const user = {
    type: 'object',
    properties: {
      name: { type: 'string' },
      email: { type: 'string', nullable: true },
      role: { type: 'string', enum: ['admin', 'member'] },
      tags: { type: 'array', items: { type: 'string' } },
      active: { type: 'boolean' },
      age: { type: 'number' },
    },
    required: ['name', 'email', 'role', 'tags', 'active'],
  };

  it('documents z.infer as a named schema and references it', () => {
    expect(spec.components.schemas.CreateUser).toEqual(user);
    const operation = spec.paths['/users'].post;
    expect(operation.requestBody.content['application/json'].schema).toEqual({
      $ref: '#/components/schemas/CreateUser',
    });
  });

  it('documents z.output intersections and references them', () => {
    expect(spec.components.schemas.UserOut.allOf).toEqual([
      user,
      { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    ]);
    expect(spec.paths['/users'].post.responses['200'].content['application/json'].schema).toEqual({
      $ref: '#/components/schemas/UserOut',
    });
  });
});
