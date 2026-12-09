import { describe, expect, it, afterEach } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';

jest.setTimeout(30000);

describe('literal envelope schemas', () => {
  afterEach(() => jest.restoreAllMocks());

  it('documents true and false literals as boolean enums', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), { routesDir: './tests/fixtures/envelope/routes' });
    await swagger.initialize();
    const schemas = swagger.getSpec()!.components.schemas;

    expect(JSON.stringify(schemas)).not.toContain('valueOf');
    const envelope = Object.entries(schemas).find(([name]) => name.startsWith('Env'))![1] as any;
    expect(envelope.properties.success).toEqual({ type: 'boolean', enum: [true] });
    expect((schemas.Fail as any).properties.success).toEqual({ type: 'boolean', enum: [false] });
    expect(log).not.toHaveBeenCalled();
  });

  it('prints the summary only in debug mode', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), {
      routesDir: './tests/fixtures/envelope/routes',
      debugMode: true,
    });
    await swagger.initialize();
    expect(log.mock.calls.flat().join('\n')).toContain('Interfaces:');
  });
});
