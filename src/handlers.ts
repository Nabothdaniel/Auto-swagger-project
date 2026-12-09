/**
 * Reads request and response body types from route handlers. The TypeScript
 * checker resolves the handler expression, so inline functions, imported
 * controllers, `RequestHandler<...>` annotations, and `satisfies` expressions
 * are all handled the same way.
 */

import path from 'path';
import fs from 'fs';
import { Node, Project, SourceFile, Type, ts } from 'ts-morph';
import { readSentValues } from './responses';
import { findRouteCalls } from './routes';
import { SchemaConverter, isUserDeclared } from './schema';
import type { QueryParameter } from './types';

export interface HandlerSchemas {
  request?: any;
  response?: any;
  /** Schemas for path parameters typed as string literals, keyed by parameter name. */
  params?: Record<string, any>;
  query?: QueryParameter[];
  statusCodes?: number[];
  ignoresBody?: boolean;
  /** Schemas for the members of a union response, keyed by the status that sends them. */
  statusResponses?: Record<number, any>;
}

// Positions of the types in Request<Params, ResBody, ReqBody, Query> and
// Response<ResBody>.
const REQUEST_PARAMS = 0;
const REQUEST_RES_BODY = 1;
const REQUEST_REQ_BODY = 2;
const REQUEST_QUERY = 3;
const RESPONSE_RES_BODY = 0;

export class HandlerTypeTable {
  private entries = new Map<string, HandlerSchemas>();

  set(
    filePath: string,
    receiver: string,
    method: string,
    routePath: string,
    schemas: HandlerSchemas
  ): void {
    this.entries.set(this.key(filePath, receiver, method, routePath), schemas);
  }

  get(
    filePath: string,
    receiver: string,
    method: string,
    routePath: string
  ): HandlerSchemas | undefined {
    return this.entries.get(this.key(filePath, receiver, method, routePath));
  }

  private key(filePath: string, receiver: string, method: string, routePath: string): string {
    return [path.normalize(filePath), receiver, method.toLowerCase(), routePath].join('|');
  }
}

/**
 * Resolves handler body types for every TypeScript route file. Named types are
 * added to `schemas` so the `$ref` entries in the returned table always resolve,
 * including types declared outside the routes directory.
 */
export function resolveHandlerTypes(
  routeFiles: string[],
  schemas: Map<string, any>,
  cwd: string
): HandlerTypeTable {
  const table = new HandlerTypeTable();
  const typedFiles = routeFiles.filter((file) => file.endsWith('.ts')).sort();
  if (typedFiles.length === 0) return table;

  const project = createProject(cwd);
  const converter = new SchemaConverter(schemas);

  typedFiles.forEach((file) => {
    const sourceFile = project.addSourceFileAtPath(file);
    collectHandlerTypes(sourceFile, converter, table);
  });

  return table;
}

function createProject(cwd: string): Project {
  const compilerOptions = {
    allowJs: true,
    noEmit: true,
    skipLibCheck: true,
    // Load only the type packages the route files import, not every @types/*.
    types: [],
  };

  const tsConfigFilePath = path.join(cwd, 'tsconfig.json');
  if (fs.existsSync(tsConfigFilePath)) {
    try {
      return new Project({
        tsConfigFilePath,
        skipAddingFilesFromTsConfig: true,
        compilerOptions,
      });
    } catch (error) {
      // Fall back to default options when the project tsconfig cannot be read
    }
  }

  return new Project({
    skipAddingFilesFromTsConfig: true,
    compilerOptions: {
      ...compilerOptions,
      strict: true,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
      moduleResolution: ts.ModuleResolutionKind.NodeJs,
    },
  });
}

function collectHandlerTypes(
  sourceFile: SourceFile,
  converter: SchemaConverter,
  table: HandlerTypeTable
): void {
  const filePath = sourceFile.getFilePath();

  findRouteCalls(sourceFile, true).forEach((route) => {
    try {
      const schemas = readHandlerSchemas(route.handlers[route.handlers.length - 1], converter);
      if (route.statusCodes) schemas.statusCodes = route.statusCodes;
      if (route.ignoresBody) schemas.ignoresBody = true;
      if (Object.keys(schemas).length > 0) {
        table.set(filePath, route.receiver, route.method, route.path, schemas);
      }
    } catch (error) {
      // Leave the route to naming-convention matching
    }
  });
}

function readHandlerSchemas(handler: Node, converter: SchemaConverter): HandlerSchemas {
  const signature = handler.getType().getCallSignatures()[0];
  if (!signature) return {};

  const [requestParam, responseParam] = signature.getParameters();
  const requestArgs = requestParam
    ? requestParam.getTypeAtLocation(handler).getTypeArguments()
    : [];
  const responseArgs = responseParam
    ? responseParam.getTypeAtLocation(handler).getTypeArguments()
    : [];

  const requestBody = specified(requestArgs[REQUEST_REQ_BODY]);
  const responseBody =
    specified(responseArgs[RESPONSE_RES_BODY]) ?? specified(requestArgs[REQUEST_RES_BODY]);

  const params = readParamSchemas(specified(requestArgs[REQUEST_PARAMS]), handler, converter);

  const statusResponses = responseBody && readStatusResponses(responseBody, handler, converter);
  const query = readQueryParameters(specified(requestArgs[REQUEST_QUERY]), handler, converter);

  return {
    ...(query && { query }),
    ...(statusResponses && { statusResponses }),
    ...(params && { params }),
    ...(requestBody && {
      request: converter.reference(requestBody, annotatedAlias(handler, 0, REQUEST_REQ_BODY)),
    }),
    ...(responseBody && {
      response: converter.reference(
        responseBody,
        annotatedAlias(handler, 1, RESPONSE_RES_BODY) ??
          annotatedAlias(handler, 0, REQUEST_RES_BODY)
      ),
    }),
  };
}

/**
 * Name of the project type alias written as a type argument of a handler
 * parameter annotation, such as `CreateUser` in `Request<P, R, CreateUser>`.
 * Aliases of inferred types, like `z.infer<typeof schema>`, lose their own name
 * in the checker, so the annotation is the only place the name survives.
 */
function annotatedAlias(handler: Node, paramIndex: number, argIndex: number): string | undefined {
  if (!Node.isFunctionLikeDeclaration(handler)) return undefined;
  const typeNode = handler.getParameters()[paramIndex]?.getTypeNode();
  if (!Node.isTypeReference(typeNode)) return undefined;

  const argument = typeNode.getTypeArguments()[argIndex];
  if (!Node.isTypeReference(argument) || argument.getTypeArguments().length > 0) return undefined;

  const symbol = argument.getTypeName().getSymbol();
  const target = symbol?.getAliasedSymbol() ?? symbol;
  const isAlias = target?.getDeclarations().every((d) => Node.isTypeAliasDeclaration(d));
  return isAlias && isUserDeclared(target) ? target?.getName() : undefined;
}

/**
 * Splits a union response such as `User | ErrorBody` by status code. Every
 * value sent must match exactly one member, and every member must be sent
 * somewhere. Otherwise nothing is returned and the whole union is documented.
 */
function readStatusResponses(
  responseType: Type,
  handler: Node,
  converter: SchemaConverter
): Record<number, any> | undefined {
  if (!responseType.isUnion() || responseType.isBoolean() || responseType.isEnum()) return;

  const members = responseType.getUnionTypes();
  // null and literal members have no named shape to assign to a status
  if (!members.every((member) => member.isObject())) return;

  const sent = readSentValues(handler);
  if (!sent) return;

  const matched = new Set<Type>();
  const entries: [number, Type[]][] = [];

  for (const [code, values] of sent) {
    const types = new Set<Type>();
    for (const value of values) {
      const valueType = value.getType();
      const candidates = members.filter((member) => valueType.isAssignableTo(member));
      if (candidates.length !== 1) return;
      types.add(candidates[0]);
      matched.add(candidates[0]);
    }
    entries.push([code, [...types]]);
  }

  if (matched.size !== members.length) return;

  return Object.fromEntries(
    entries.map(([code, types]) => {
      const schemas = types.map((type) => converter.reference(type));
      return [code, schemas.length === 1 ? schemas[0] : { oneOf: schemas }];
    })
  );
}

/**
 * Schemas for the path parameters that narrow the default `string`: string
 * literals, unions of them, and string enums. Other types are skipped before
 * conversion so they never reach the schema registry. A path value is always a
 * string, and a branded string has no OpenAPI form beyond `string`.
 */
function readParamSchemas(
  paramsType: Type | undefined,
  handler: Node,
  converter: SchemaConverter
): Record<string, any> | undefined {
  const entries: [string, any][] = [];

  paramsType?.getProperties().forEach((property) => {
    // Optional parameters include undefined, which a present path value never is
    const type = property.getTypeAtLocation(handler).getNonNullableType();
    const members = type.isUnion() ? type.getUnionTypes() : [type];
    if (members.every((member) => member.isStringLiteral())) {
      entries.push([property.getName(), converter.reference(type)]);
    }
  });

  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/**
 * One query parameter for each property of the handler's query type. Express
 * defaults that type to `ParsedQs`, which names no parameters.
 */
function readQueryParameters(
  queryType: Type | undefined,
  handler: Node,
  converter: SchemaConverter
): QueryParameter[] | undefined {
  if (!queryType || !(queryType.isObject() || queryType.isIntersection())) return undefined;
  if (queryType.isArray() || queryType.getSymbol()?.getName() === 'ParsedQs') return undefined;

  const parameters = queryType.getProperties().map((property) => ({
    name: property.getName(),
    required: !property.isOptional(),
    // A parameter that is present is never undefined or null
    schema: converter.reference(property.getTypeAtLocation(handler).getNonNullableType()),
  }));

  return parameters.length > 0 ? parameters : undefined;
}

/**
 * Express defaults unspecified body types to `any`. Those, `unknown`, `never`,
 * and `void` carry no schema information.
 */
function specified(type: Type | undefined): Type | undefined {
  if (!type) return undefined;
  if (type.isAny() || type.isUnknown() || type.isNever() || type.isVoid()) return undefined;
  if (type.isUndefined() || type.isNull()) return undefined;
  return type;
}
