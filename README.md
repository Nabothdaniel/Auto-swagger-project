# Express Auto Swagger

[![npm version](https://img.shields.io/npm/v/@nabothdaniel/express-auto-doc-ts.svg)](https://www.npmjs.com/package/@nabothdaniel/express-auto-doc-ts)
[![npm downloads](https://img.shields.io/npm/dm/@nabothdaniel/express-auto-doc-ts.svg)](https://www.npmjs.com/package/@nabothdaniel/express-auto-doc-ts)
[![CI](https://github.com/Nabothdaniel/Auto-swagger-project/actions/workflows/ci.yml/badge.svg)](https://github.com/Nabothdaniel/Auto-swagger-project/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Express Auto Swagger generates an OpenAPI 3 document from an Express and TypeScript codebase. It scans route files, resolves TypeScript interfaces and type aliases, builds request and response schemas, and serves Swagger UI from your application.

The goal is to keep API documentation close to the code that defines the API. You write ordinary Express routes and TypeScript types. The package turns them into a usable specification without requiring a second set of hand-written annotations.

## At a glance

This route file, with no comments or decorators:

```typescript
import { Router, Request, Response } from 'express';

interface Product {
  id: string;
  name: string;
  price: number;
}

type ProductInput = Omit<Product, 'id'>;

const router = Router();

router.post('/products', (req: Request<{}, Product, ProductInput>, res: Response<Product>) => {
  res.status(201).json({ id: 'p_1', ...req.body });
});

export default router;
```

generates this operation and these schemas:

```json
{
  "paths": {
    "/products": {
      "post": {
        "summary": "POST /products",
        "tags": ["products"],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": { "schema": { "$ref": "#/components/schemas/ProductInput" } }
          }
        },
        "responses": {
          "201": {
            "description": "Created",
            "content": {
              "application/json": { "schema": { "$ref": "#/components/schemas/Product" } }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "Product": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "name": { "type": "string" },
          "price": { "type": "number" }
        },
        "required": ["id", "name", "price"]
      },
      "ProductInput": {
        "type": "object",
        "properties": {
          "name": { "type": "string" },
          "price": { "type": "number" }
        },
        "required": ["name", "price"]
      }
    }
  }
}
```

The `201` comes from `res.status(201)`, the request body from the third type argument of `Request`, and `ProductInput` is expanded from `Omit<Product, 'id'>`.

## What it provides

- Route discovery for TypeScript and JavaScript files in common route folders.
- Schema generation from interfaces and type aliases, including arrays, unions, intersections, nested types, literal values, nullable fields, and common utility types such as `Partial`.
- Request and response schemas read from `Request<...>`, `Response<...>`, and `RequestHandler<...>` types on your handlers, with conventional names such as `CreateUserRequest` as a fallback.
- Include and exclude filters for generated paths.
- Multiple server definitions, API version metadata, custom schemas, and security schemes.
- Swagger UI mounted inside the Express application.
- Optional file watching for local development.

## Requirements

- Node.js 20, or 22 or newer. Node.js 22 or 24 is recommended for development.
- Express 4.17 or newer. Express 5 is supported and recommended for new applications.
- TypeScript 5 or newer in the application being scanned.

## Installation

```bash
npm install @nabothdaniel/express-auto-doc-ts
```

Express is a peer dependency and should already be installed in your project.

## Quick start

Keep routes in their own directory. The scanner reads the source files on disk, so `routesDir` should point to the directory containing them.

```typescript
// routes/userRoutes.ts
import { Router, Request, Response } from 'express';

interface CreateUserRequest {
  name: string;
  age: number;
}

interface User {
  id: string;
  name: string;
  age: number;
}

const router = Router();

router.post('/users', (req: Request<{}, User, CreateUserRequest>, res: Response<User>) => {
  res.status(201).json({ id: 'user-123', ...req.body });
});

export default router;
```

Mount the router, then initialize the documentation generator:

```typescript
// server.ts
import express from 'express';
import { AutoSwagger } from '@nabothdaniel/express-auto-doc-ts';
import userRoutes from './routes/userRoutes';

const app = express();
app.use(express.json());
app.use(userRoutes);

const swagger = new AutoSwagger(app, {
  title: 'Users API',
  version: '1.0.0',
  description: 'Example user service',
  routesDir: './routes',
  docsRoute: '/api-docs',
});

swagger.initialize().then(() => {
  app.listen(3000, () => {
    console.log('API running at http://localhost:3000');
    console.log('Documentation available at http://localhost:3000/api-docs');
  });
});
```

Open `http://localhost:3000/api-docs` to view the generated documentation.

A complete runnable project is in [examples/basic](examples/basic). It installs the published package, mounts nested routers under `/api`, and needs only `npm install` and `npm start`.

## Mounted routers

Routes are documented with the full path they are served from. Prefixes passed to `app.use()` and nested `router.use()` calls are combined with the route path:

```typescript
// src/routes/productRoutes.ts
router.get('/:id', getProduct);

// src/routes/index.ts
router.use('/products', productRoutes);

// src/app.ts
app.use('/api', routes);
```

This produces `/api/products/{id}`, tagged `products`. The scanner reads the route files plus the files directly inside each directory between `routesDir` and the working directory, which is where `app.ts`, `server.ts`, or `index.ts` normally live. An entry point kept elsewhere, a prefix built from a variable, and routers created by a factory function are not resolved; those routes keep the path declared in the route file.

## How request and response types are found

The types you already wrote on a handler are used first. The TypeScript checker resolves the handler, so all of these forms work, including handlers imported from a controller file and handlers registered after middleware:

```typescript
// Request<Params, ResBody, ReqBody> and Response<ResBody>
export const createProduct = (
  req: Request<{}, Product, ProductInput>,
  res: Response<Product>
) => {};

// RequestHandler<Params, ResBody, ReqBody>
export const patchProduct: RequestHandler<{ id: string }, Product, ProductPatch> = (req, res) => {};

// satisfies
router.get('/products/:id', ((req, res) => {}) satisfies RequestHandler<{ id: string }, Product>);

router.post('/products', requireAuth, createProduct);
```

`POST /products` gets a request body of `#/components/schemas/ProductInput` and a response of `#/components/schemas/Product`. A `Response<Product[]>` becomes an array of references. Named types are added to `components.schemas` wherever they are declared, so types kept in `src/types` or `src/models` do not need to live inside `routesDir`.

The naming-convention fallback, which links `CreateProductRequest` to `POST /products`, only sees the directories that are scanned. When your handlers are untyped or `inferHandlerTypes` is `false`, point `typesDir` at the folders that hold your types:

```typescript
new AutoSwagger(app, {
  routesDir: './src/routes',
  typesDir: ['./src/types', './src/models'],
});
```

A `typesDir` that does not exist logs a warning and is skipped. `node_modules`, `dist`, `build`, `coverage`, test files, and `.d.ts` files are never scanned.

When a handler has no body types, the scanner falls back to naming conventions: `POST /users` looks for `CreateUserRequest` and `CreateUserResponse`, `PUT` for `UpdateUser...`, `PATCH` for `PatchUser...`, `GET` for `GetUserResponse`, and `DELETE` for `DeleteUserResponse`.

Resolving handler types loads the Express type definitions, which adds roughly two to three seconds to each scan. Set `inferHandlerTypes: false` to skip it and rely on naming conventions only.

`POST`, `PUT`, and `PATCH` operations are documented with a request body unless the code shows that none is read: every handler and middleware on the route uses only parts of the request such as `params`, `query`, and `headers`. A declared body type or a matching `CreateUserRequest` style interface keeps the body. So does anything the scanner cannot inspect, including wrappers such as `asyncHandler(fn)` and passing `req` to another function. Middleware added with `use()` is not inspected. With `inferHandlerTypes` disabled, only inline handlers are inspected.

## Path parameters

With `inferHandlerTypes` enabled, the first type argument of `Request` or `RequestHandler` narrows a path parameter:

```typescript
type OrderStatus = 'open' | 'shipped';

router.get('/orders/:status/:id', (req: Request<{ status: OrderStatus; id: string }>, res) => {
  res.json({});
});
```

`status` references the `OrderStatus` schema and `id` stays a string. String literals, unions of them, and string enums are documented this way. Every other parameter, including `number` and branded strings, is documented as `{ "type": "string" }`, because Express passes path values as strings.

## Query parameters

With `inferHandlerTypes` enabled, each property of the fourth type argument of `Request<Params, ResBody, ReqBody, Query>` becomes an `in: query` parameter:

```typescript
interface ListProductsQuery {
  page?: number;
  sort: 'price' | 'name';
}

router.get('/products', (req: Request<{}, Product[], never, ListProductsQuery>, res) => {
  res.json([]);
});
```

`page` is documented as optional and `sort` as required. A handler without a query type gets no query parameters.

## Response status codes

Each operation lists the status codes its handler sends. These calls are read from the handler body:

- `res.status(201).json(...)` documents `201 Created`.
- `res.sendStatus(204)` and `res.status(204).end()` document `204 No Content`, without a `content` entry.
- A bare `res.json()` or `res.send()` documents `200`.

A handler with several calls, such as `404` for a missing record and `200` for the record, gets one response per code.

The status can be a literal or a value whose type is known:

- `res.status(found ? 200 : 404)` documents both codes.
- With `inferHandlerTypes` enabled (the default), constants such as `const CREATED = 201`, enum members such as `HttpStatus.CREATED`, and variables typed as a union such as `200 | 404` are read too.

A status typed as `number`, or as a whole enum such as a `status: HttpStatus` parameter, is ignored rather than guessed. A handler with no readable status keeps a single `200` response.

With `inferHandlerTypes` enabled, a union response is split by status. For `Response<User | ErrorBody>`, a handler that calls `res.status(404).json({ error })` and `res.json(user)` documents `ErrorBody` under `404` and `User` under `200`. The whole union stays on the success statuses when a value matches no member or several, a member is never sent directly, or a status is set apart from its body.

Inline handlers are always read. Controllers imported from other files, and helpers such as `asyncHandler(fn)`, are followed when `inferHandlerTypes` is enabled, because that is when the TypeScript checker runs.

## How type inference works

The scanner uses ts-morph to resolve types instead of looking for words in a type's printed text. This means the following declarations produce meaningful OpenAPI schemas:

```typescript
type UserRole = 'admin' | 'member';

interface Profile {
  role: UserRole;
  tags: string[];
  preferences: {
    newsletter: boolean;
  };
  note?: string | null;
}

type EditableProfile = Partial<Profile>;
```

The generated document represents literal unions with `oneOf`, arrays with `items`, nested named types with component references, and explicit `null` members with `nullable: true`. An optional property is not automatically nullable; those are different concepts in OpenAPI.

## Configuration

`AutoSwaggerOptions` supports these fields:

| Option              | Type                  | Description                                                                                   |
| ------------------- | --------------------- | --------------------------------------------------------------------------------------------- |
| `title`             | `string`              | Title displayed in the specification and Swagger UI.                                          |
| `version`           | `string`              | API version placed in the OpenAPI `info` object.                                              |
| `description`       | `string`              | API description.                                                                              |
| `docsRoute`         | `string`              | Express path where Swagger UI is mounted. Defaults to `/docs`.                                |
| `specRoute`         | `string \| false`     | Path that returns the document as JSON. Defaults to `<docsRoute>/openapi.json`.               |
| `debugMode`         | `boolean`             | Enables diagnostic logging during scanning and refreshes.                                     |
| `routesDir`         | `string`              | Directory to scan. Defaults to common `routes`, `src/routes`, `src/api`, and `api` locations. |
| `typesDir`          | `string \| string[]`  | Extra directories to scan for interfaces and type aliases, in addition to `routesDir`.        |
| `servers`           | `ServerConfig[]`      | Server URLs included in the generated document.                                               |
| `watchForChanges`   | `boolean`             | Rescans source files after changes during development.                                        |
| `apiVersions`       | `ApiVersion[]`        | Version metadata with a version and base path.                                                |
| `excludePaths`      | `string[]`            | Excludes generated paths containing any listed value.                                         |
| `includeOnly`       | `string[]`            | Includes only generated paths containing any listed value.                                    |
| `customSchemas`     | `Record<string, any>` | Adds schemas directly to `components.schemas`.                                                |
| `securitySchemes`   | `Record<string, any>` | Adds entries to `components.securitySchemes`.                                                 |
| `inferHandlerTypes` | `boolean`             | Reads request and response body types from handler signatures. Defaults to `true`.            |

Example configuration:

```typescript
const swagger = new AutoSwagger(app, {
  title: 'Orders API',
  version: '2.0.0',
  docsRoute: '/api-docs',
  routesDir: './src/routes',
  servers: [
    { url: 'http://localhost:3000', description: 'Local development' },
    { url: 'https://api.example.com', description: 'Production' },
  ],
  securitySchemes: {
    bearerAuth: {
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    },
  },
});
```

## Refreshing and shutting down

Initialization is asynchronous:

```typescript
await swagger.initialize();
```

You can rescan the source files after a change:

```typescript
await swagger.refresh();
```

When watch mode is enabled, close the watcher during application shutdown:

```typescript
process.on('SIGTERM', () => {
  swagger.close();
});
```

The same instance keeps the Swagger UI route registered and updates the served specification after a refresh.

## Using with AI coding agents

The generated document gives an agent an accurate, current description of your API without hand-written annotations.

### Read the specification as JSON

Agents, client generators, and tools such as Postman can fetch the document from `<docsRoute>/openapi.json`, which is `/docs/openapi.json` by default. It always returns the same document as Swagger UI, including after a refresh.

```bash
curl http://localhost:3000/api-docs/openapi.json
```

Set `specRoute` to serve it elsewhere, or to `false` to turn the route off. Middleware mounted on `docsRoute` before `initialize()`, such as authentication, also protects the default path. A custom path outside `docsRoute` needs its own protection.

In code, `getSpec()` returns the document, or `null` before initialization or when no routes were found.

### Give your agent the rules

The package ships [llms.txt](llms.txt), a short reference written for agents. After installing, it is at `node_modules/@nabothdaniel/express-auto-doc-ts/llms.txt`. Add this to your project's `AGENTS.md`, `CLAUDE.md`, or equivalent:

```markdown
API docs are generated by @nabothdaniel/express-auto-doc-ts. Before adding or
changing a route, read node_modules/@nabothdaniel/express-auto-doc-ts/llms.txt.
Do not write Swagger annotations or edit the generated document by hand.
```

## Error handling

Configuration and scanning failures throw `AutoSwaggerError`, which carries a `code` property. If `routesDir` is set to a directory that does not exist, `initialize()` rejects with the `ROUTE_SCAN_ERROR` code instead of serving an empty document.

```typescript
import { AutoSwagger, AutoSwaggerError } from '@nabothdaniel/express-auto-doc-ts';

try {
  await swagger.initialize();
} catch (error) {
  if (error instanceof AutoSwaggerError) {
    console.error(error.code, error.message);
  }
}
```

The option and document types (`AutoSwaggerOptions`, `ServerConfig`, `ApiVersion`, `RouteInfo`, `QueryParameter`, `SwaggerSpec`) are exported from the package entry point.

## Known limitations

These are not supported yet. Pull requests are welcome; see the open issues.

- Validation library schemas such as zod or joi are not read at runtime. Zod types work through TypeScript: `type CreateUser = z.infer<typeof createUserSchema>` (or `z.input`, `z.output`) used in `Request<P, Res, CreateUser>` is documented as the `CreateUser` schema. Refinements that do not change the TypeScript type, such as `.email()`, `.min()`, or `.int()`, are not reflected. Declare the alias in your project and use it in the handler annotation to get a `$ref`; a bare `z.infer<...>` in the annotation is inlined.
- Handler types are resolved only when `@types/express` can be found from the scanned files. Otherwise the scanner falls back to naming conventions, and bodies without a matching type are documented as `{ "type": "object" }`.

## Why not swagger-jsdoc or swagger-autogen?

Those tools are useful when documentation is driven by comments or explicit annotations. Express Auto Swagger is intended for teams that want TypeScript types to be the primary source of request and response schemas.

| Tool                 | Primary input                                | Typical workflow                                     |
| -------------------- | -------------------------------------------- | ---------------------------------------------------- |
| Express Auto Swagger | Express routes and TypeScript types          | Define routes and types; generate the document.      |
| swagger-jsdoc        | JSDoc annotations plus an OpenAPI definition | Maintain documentation comments beside handlers.     |
| swagger-autogen      | Route source and optional annotations        | Infer route structure, then refine generated output. |
| NestJS Swagger       | Nest decorators and metadata                 | Add decorators to controllers and DTOs.              |

For example, a manually documented approach may require an annotation block:

```typescript
/**
 * @swagger
 * /users:
 *   post:
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateUserRequest'
 */
```

With Express Auto Swagger, the route and TypeScript request type remain the source of truth. The tradeoff is that the package follows naming conventions and currently focuses on Express rather than supporting every framework.

## Project status

The package is actively developed. Released changes and unreleased work are listed in [CHANGELOG.md](CHANGELOG.md), and planned features are tracked in the [open issues](https://github.com/Nabothdaniel/Auto-swagger-project/issues).

## Development

```bash
npm install
npm test -- --runInBand
npm run lint
npm run build
npm run dev
```

The sample application serves its UI at `/api-docs`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the review and contribution process.

## Reporting issues

For a bug, include a minimal route, the relevant TypeScript type, generated OpenAPI output, Node.js version, and package version. Security issues should be reported privately according to [SECURITY.md](SECURITY.md).

Release history is recorded in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
