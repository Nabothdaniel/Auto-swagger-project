# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Document zod schemas through their inferred types. `type CreateUser = z.infer<typeof schema>` (also `z.input` and `z.output`) used in a handler annotation is documented as the `CreateUser` schema, and the operation references it with a `$ref`. Previously the body was inlined and the type name was lost. Refinements that do not change the TypeScript type are not reflected.

### Changed

- Document a union of string, number, or boolean literals as one enum, such as `{ "type": "string", "enum": ["admin", "member"] }`, instead of a `oneOf` of single-value enums.

## [1.5.0] - 2026-12-06

### Added

- Document query parameters from the `Query` type argument of `Request<Params, ResBody, ReqBody, Query>`. Optional properties become `required: false` ([#19](https://github.com/Nabothdaniel/Auto-swagger-project/issues/19)).

### Changed

- Require Node.js 20, or 22 or newer. Node.js 18 is no longer supported.

### Fixed

- Stop documenting a required request body on `POST`, `PUT`, and `PATCH` operations whose handlers never read it. The body is kept whenever it is typed, matches a naming convention, or might be read. `RouteInfo` gains an optional `ignoresBody` field.
- Split a union response such as `Response<User | ErrorBody>` by status code. `User` is documented on the success status and `ErrorBody` on the error statuses that send it, instead of the whole union on every success status. The union is kept when a sent value cannot be tied to one status and one member.
- Document optional and nullable booleans, such as `paused?: boolean`, as `{ "type": "boolean" }`. They were emitted as objects referencing a `valueOf` schema that does not exist, which made the document invalid. `true` and `false` literal types now produce boolean schemas too.
- Convert Express path syntax to valid OpenAPI paths. `:id(\\d+)` and `:name.:ext` no longer produce invalid parameter names. An optional parameter such as `/users/:id?` (Express 4) or `/users{/:id}` (Express 5) is documented as `/users` and `/users/{id}`, and an Express 5 wildcard such as `/files/*path` is documented as `/files/{path}`.

### Security

- Upgrade `ts-morph` to 28, which resolves the moderate `minimatch` advisories that `npm audit` reported for installs of this package.

## [1.4.0] - 2026-12-05

### Added

- Serve the generated document as JSON at `<docsRoute>/openapi.json`. Use the new `specRoute` option to change the path, or set it to `false` to disable the route. The route is on by default.
- Document path parameters from the handler's `Request<Params, ...>` (or `RequestHandler<...>`) type argument. A string literal union such as `status: 'open' | 'shipped'`, or a string enum, is emitted as the matching schema. Every other parameter keeps the `string` schema, because path values are strings at runtime. Thanks to [@PrathaMesh3056](https://github.com/PrathaMesh3056) ([#23](https://github.com/Nabothdaniel/Auto-swagger-project/pull/23)).

## [1.3.0] - 2026-12-05

### Changed

- Reduce the published package size by no longer shipping source maps, and remove an unused internal module.

### Fixed

- Correct the README quick start, which defined its route outside `routesDir` and documented no routes.
- Keep `getSpec()` returning the generated document. It returned `null` once the five minute scan cache expired.

### Added

- Ship `llms.txt`, a usage reference for AI coding agents, and document how to serve the specification as JSON.
- Read status codes from constants, enum members, and unions of numeric literals when `inferHandlerTypes` is enabled, and from conditional expressions such as `res.status(found ? 200 : 404)` in every mode. A status typed as `number` or as a whole enum is still ignored. Routes that send these statuses now document the real codes instead of a single `200`.

## [1.2.1] - 2026-12-05

### Fixed

- Stop `initialize()` from failing when a response interface is matched by naming convention and the handler sends no `200`, such as `res.status(201)` or `res.sendStatus(204)`. The interface is now linked to every successful response that has a body, so a handler that sends both `200` and `201` references it from both.

## [1.2.0] - 2026-10-12

### Added

- Add the `typesDir` option, a path or list of paths scanned for interfaces and type aliases in addition to `routesDir`. Types kept in `src/types` or `src/models` now reach `components.schemas` and the naming-convention links without living in the routes directory. A missing directory logs a warning. Watch mode also watches these directories.
- Infer request and response schemas from handler types. `Request<P, ResBody, ReqBody>`, `Response<ResBody>`, `RequestHandler<...>` annotations, and `satisfies RequestHandler<...>` are resolved with the TypeScript checker for inline handlers, imported controllers, and handlers registered after middleware. Naming conventions remain the fallback for untyped handlers.
- Add the `inferHandlerTypes` option, enabled by default. Set it to `false` to skip handler resolution, which adds roughly two to three seconds to each scan.
- Add optional `requestSchema` and `responseSchema` fields to `RouteInfo`.

### Changed

- Document the status codes a handler sends instead of a fixed `200` response. `res.status(201).json()` is reported as `201 Created`, `res.sendStatus(204)` and `res.status(204).end()` as `204 No Content` with no `content` entry, and a handler with several status calls gets one response per code. Only numeric literals are read; a computed status, or a handler with no readable status, keeps the single `200` response. This changes the generated OpenAPI shape for routes that send a status other than 200. Imported controllers are followed when `inferHandlerTypes` is enabled.
- Add an optional `statusCodes` field to `RouteInfo`.

### Fixed

- Skip `coverage` directories when scanning for types, as the route scanner already does.
- Detect `router.route('/x').get().post()` chains and routers with any variable name, such as `const api = Router()`. Routes are now found with the TypeScript syntax tree instead of a regular expression, so calls like `map.get('key')`, `axios.get('/url')`, and routes inside comments or strings are no longer reported. A router is recognized by its `express()` or `Router()` initializer, an Express type annotation, or a name ending in `router` or `app`. Routes come out in source order.
- Register named types that operations and other schemas refer to even when they are declared outside `routesDir`, so generated `$ref` entries resolve.
- Emit a `$ref` for a type that refers to itself instead of failing to generate its schema.

## [1.1.1] - 2026-09-21

### Fixed

- Report routes with the prefix of the router they are mounted on. `app.use('/api', router)` and nested `router.use()` calls are resolved through default, named, and `require` imports, and a router mounted more than once is documented under each prefix.
- Match request and response interfaces for prefixed routes by their resource segment, so `/api/products/{id}` still links `GetProductResponse`.

### Changed

- Tag operations by the first resource segment, skipping `api`, version segments such as `v1`, and path parameters. Routes declared as `/api/users` were tagged `api` and are now tagged `users`.

## [1.1.0] - 2026-09-21

### Added

- Add a `close()` method for explicit watcher cleanup.
- Export `AutoSwaggerError` and the public option and document types from the package entry point.
- Add an `exports` map to `package.json`. Deep imports such as `@nabothdaniel/express-auto-doc-ts/dist/errors` are no longer supported; import from the package root.
- Include a `LICENSE` file in the published package.

### Changed

- Reject `initialize()` with a `ROUTE_SCAN_ERROR` when a configured `routesDir` does not exist, instead of serving an empty document.
- Remove stale build output before each build and embed sources in the published source maps.

### Fixed

- Point the `types` entry at `dist/index.d.ts`. Versions 1.0.0 and 1.0.1 referenced a declaration file that was not published, so strict TypeScript projects failed with TS7016.
- Reference request and response interfaces from operations instead of emitting a bare `object` schema.
- Resolve request and response interfaces for singular and plural route names.
- Prevent watch mode from retaining untracked file watchers and refresh timers.
- Keep one Swagger UI middleware registration and serve the latest spec after a refresh.
- Resolve interfaces and type aliases structurally with ts-morph instead of string matching.
- Preserve literal unions, nested types, arrays, intersections, nullable fields, and `Partial` properties.
- Configure Jest and ESLint so the repository test and lint scripts run locally, and track `jest.config.js` so they also run in CI.
- Align the supported Node.js minimum with ts-morph and test current LTS lines in CI.

### Tests

- Assert generated OpenAPI paths and interface references for the sample users API.
- Assert that a missing `routesDir` rejects with `ROUTE_SCAN_ERROR`.

## [1.0.0] - 2025-11-10

### Added

- Initial release
- Automatic OpenAPI/Swagger documentation generation from Express routes
- TypeScript support with automatic type inference
- Watch mode for automatic documentation updates
- Multi-version API support
- Path filtering capabilities
- Custom schema support
- Security scheme configurations
- Built-in Swagger UI integration
