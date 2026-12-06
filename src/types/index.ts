export interface AutoSwaggerOptions {
  title?: string;
  version?: string;
  description?: string;
  docsRoute?: string;
  /** Path that returns the document as JSON. Defaults to `<docsRoute>/openapi.json`; false disables it. */
  specRoute?: string | false;
  debugMode?: boolean;
  routesDir?: string;
  /** Extra directories to scan for interfaces and type aliases, besides routesDir. */
  typesDir?: string | string[];
  servers?: ServerConfig[];
  watchForChanges?: boolean;
  apiVersions?: ApiVersion[];
  excludePaths?: string[];
  includeOnly?: string[];
  customSchemas?: Record<string, any>;
  securitySchemes?: Record<string, any>;
  inferHandlerTypes?: boolean;
}

export interface ServerConfig {
  url: string;
  description: string;
}

export interface ApiVersion {
  version: string;
  basePath: string;
  description?: string;
}

export interface QueryParameter {
  name: string;
  required: boolean;
  schema: Record<string, any>;
}

export interface RouteInfo {
  path: string;
  method: string;
  file?: string;
  version?: string;
  requestSchema?: Record<string, any>;
  responseSchema?: Record<string, any>;
  /**
   * Schemas for path parameters typed as string literals or string enums in the
   * handler's params type, keyed by name. Other parameters are plain strings.
   */
  paramSchemas?: Record<string, any>;
  /** Query parameters read from the handler's query type. */
  queryParams?: QueryParameter[];
  /** Status codes the handler sends, read from numeric literals. Defaults to 200. */
  statusCodes?: number[];
  /** Set when no handler can read the request body, so none is documented. */
  ignoresBody?: boolean;
  /** Schemas for the members of a union response, keyed by the status that sends them. */
  statusResponses?: Record<number, any>;
}

export interface SwaggerSpec {
  openapi: string;
  info: any;
  servers: ServerConfig[];
  paths: Record<string, any>;
  components?: any;
}
