import { describe, expect, it, jest, afterEach } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';

describe('getSpec', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps returning the document after the scan cache expires', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), { routesDir: './routes' });
    expect(swagger.getSpec()).toBeNull();

    await swagger.initialize();
    const first = swagger.getSpec();
    const later = Date.now() + 6 * 60 * 1000;
    jest.spyOn(Date, 'now').mockReturnValue(later);

    expect(Object.keys(first?.paths ?? {}).length).toBeGreaterThan(0);
    expect(swagger.getSpec()).toEqual(first);
  });
});
