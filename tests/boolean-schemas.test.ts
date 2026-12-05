import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';

jest.setTimeout(30000);

describe('boolean schemas', () => {
  let schemas: Record<string, any>;
  let consoleLog: jest.SpyInstance;

  beforeAll(async () => {
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), { routesDir: './tests/fixtures/boolean/routes' });
    await swagger.initialize();
    schemas = swagger.getSpec()!.components.schemas;
  });

  afterAll(() => {
    consoleLog.mockRestore();
  });

  const boolean = { type: 'boolean' };

  it.each(['Flags', 'FlagChanges'])('documents booleans in %s', (name) => {
    expect(schemas[name].properties).toEqual({
      required: boolean,
      optional: boolean,
      nullable: { type: 'boolean', nullable: true },
      on: { type: 'boolean', enum: [true] },
      off: { type: 'boolean', enum: [false] },
      list: { type: 'array', items: boolean },
      mixed: { oneOf: [{ type: 'string' }, boolean] },
    });
  });

  it('adds no reference to boolean internals', () => {
    expect(JSON.stringify(schemas)).not.toContain('valueOf');
  });
});
