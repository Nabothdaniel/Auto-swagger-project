import { describe, expect, it, beforeAll, afterAll } from '@jest/globals';
import express from 'express';
import { AutoSwagger } from '../src';
import { toOpenApiPaths } from '../src/mounts';
import type { SwaggerSpec } from '../src';

jest.setTimeout(30000);

describe('Express path syntax', () => {
  let spec: SwaggerSpec;
  let consoleLog: jest.SpyInstance;

  beforeAll(async () => {
    consoleLog = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const swagger = new AutoSwagger(express(), {
      routesDir: './tests/fixtures/path-syntax/routes',
    });
    await swagger.initialize();
    spec = swagger.getSpec() as SwaggerSpec;
  });

  afterAll(() => {
    consoleLog.mockRestore();
  });

  const paramNames = (path: string) =>
    (spec.paths[path].get.parameters ?? []).map((param: { name: string }) => param.name);

  it('documents an optional parameter as the paths with and without it', () => {
    expect(spec.paths['/users']).toBeDefined();
    expect(spec.paths['/users'].get.parameters).toBeUndefined();
    expect(paramNames('/users/{id}')).toEqual(['id']);
    expect(Object.keys(spec.paths).filter((path) => path.includes('?'))).toEqual([]);
  });

  it('drops the regex from a parameter name', () => {
    expect(paramNames('/orders/{id}')).toEqual(['id']);
  });

  it('separates parameters that share a path segment', () => {
    expect(paramNames('/files/{name}.{ext}')).toEqual(['name', 'ext']);
    expect(paramNames('/pairs/{left}-{right}')).toEqual(['left', 'right']);
  });

  it('documents several optional parameters as leading runs', () => {
    ['/tree', '/tree/{org}', '/tree/{org}/{repo}'].forEach((path) => {
      expect(spec.paths[path]).toBeDefined();
    });
    expect(spec.paths['/tree/{repo}']).toBeUndefined();
  });

  it('documents an Express 5 optional group as the paths with and without it', () => {
    expect(spec.paths['/monitors']).toBeDefined();
    expect(spec.paths['/monitors'].get.parameters).toBeUndefined();
    expect(paramNames('/monitors/{id}')).toEqual(['id']);
    ['/chain', '/chain/{first}', '/chain/{first}/{second}'].forEach((path) => {
      expect(spec.paths[path]).toBeDefined();
    });
    expect(
      Object.keys(spec.paths).filter((path) => path.includes('{/') || path.includes('/}'))
    ).toEqual([]);
  });

  it('documents an Express 5 named wildcard as a path parameter', () => {
    expect(paramNames('/docs/{path}')).toEqual(['path']);
    expect(spec.paths['/docs/*path']).toBeUndefined();
  });

  it('expands Express 5 syntax', () => {
    expect(toOpenApiPaths('/users{/:id}')).toEqual(['/users', '/users/{id}']);
    expect(toOpenApiPaths('{/:id}')).toEqual(['/', '/{id}']);
    expect(toOpenApiPaths('/file{.:ext}')).toEqual(['/file', '/file.{ext}']);
    expect(toOpenApiPaths('/a{/:x}{/:y}')).toEqual(['/a', '/a/{x}', '/a/{x}/{y}']);
    expect(toOpenApiPaths('/files/*path')).toEqual(['/files/{path}']);
  });

  it('leaves plain and wildcard paths unchanged', () => {
    expect(toOpenApiPaths('/plain/path')).toEqual(['/plain/path']);
    expect(toOpenApiPaths('/files/*')).toEqual(['/files/*']);
    expect(toOpenApiPaths('/:id?')).toEqual(['/', '/{id}']);
    expect(toOpenApiPaths('/u/:id?/posts')).toEqual(['/u/posts', '/u/{id}/posts']);
  });
});
