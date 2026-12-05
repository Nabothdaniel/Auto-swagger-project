/**
 * Decides whether any handler of a route could read the request body. A body is
 * only left out of the document when every handler is a function that can be
 * inspected and uses nothing but known body-free parts of the request. Anything
 * else, such as a wrapper call or passing the request on, keeps the body.
 */

import { Node, SyntaxKind } from 'ts-morph';
import type {
  ArrowFunction,
  FunctionDeclaration,
  FunctionExpression,
  MethodDeclaration,
} from 'ts-morph';

type FunctionLike = ArrowFunction | FunctionExpression | FunctionDeclaration | MethodDeclaration;

const BODY_FREE_MEMBERS = new Set([
  'baseUrl',
  'cookies',
  'get',
  'header',
  'headers',
  'hostname',
  'ip',
  'ips',
  'method',
  'originalUrl',
  'params',
  'path',
  'protocol',
  'query',
  'secure',
  'signedCookies',
  'url',
  'user',
]);
const MAX_DEPTH = 5;

/** Without `followReferences` only inline functions can be inspected. */
export function ignoresRequestBody(handlers: Node[], followReferences: boolean): boolean {
  return handlers.every((handler) => {
    const fn = resolveFunction(handler, 0, followReferences);
    return fn !== undefined && !mayReadBody(fn);
  });
}

function mayReadBody(fn: FunctionLike): boolean {
  const body = fn.getBody();
  if (!body) return true;

  const identifiers = fn.getDescendantsOfKind(SyntaxKind.Identifier);
  if (!Node.isArrowFunction(fn) && identifiers.some((id) => id.getText() === 'arguments')) {
    return true;
  }

  const request = fn.getParameters()[0];
  if (!request) return false;
  if (request.isRestParameter()) return true;

  const name = request.getNameNode();
  if (Node.isObjectBindingPattern(name)) {
    return name.getElements().some((element) => {
      const property = element.getPropertyNameNode() ?? element.getNameNode();
      return (
        element.getDotDotDotToken() !== undefined || !BODY_FREE_MEMBERS.has(property.getText())
      );
    });
  }
  if (!Node.isIdentifier(name)) return true;

  return identifiers.some((id) => {
    if (id === name || id.getText() !== name.getText()) return false;
    const parent = id.getParent();
    return !(
      Node.isPropertyAccessExpression(parent) &&
      parent.getExpression() === id &&
      BODY_FREE_MEMBERS.has(parent.getName())
    );
  });
}

function resolveFunction(
  node: Node,
  depth: number,
  followReferences: boolean
): FunctionLike | undefined {
  if (depth > MAX_DEPTH) return undefined;

  if (
    Node.isArrowFunction(node) ||
    Node.isFunctionExpression(node) ||
    Node.isFunctionDeclaration(node) ||
    Node.isMethodDeclaration(node)
  ) {
    return node;
  }

  const next = (child: Node | undefined) =>
    child && resolveFunction(child, depth + 1, followReferences);

  if (
    Node.isParenthesizedExpression(node) ||
    Node.isAsExpression(node) ||
    Node.isSatisfiesExpression(node) ||
    Node.isNonNullExpression(node) ||
    Node.isExportAssignment(node)
  ) {
    return next(node.getExpression());
  }

  if (
    Node.isVariableDeclaration(node) ||
    Node.isPropertyAssignment(node) ||
    Node.isPropertyDeclaration(node)
  ) {
    return next(node.getInitializer());
  }

  if (followReferences && (Node.isIdentifier(node) || Node.isPropertyAccessExpression(node))) {
    let symbol = node.getSymbol();
    while (symbol?.isAlias()) symbol = symbol.getAliasedSymbol();
    const declarations = symbol?.getDeclarations() ?? [];
    // Overloads or merged declarations leave it unclear which function runs
    return declarations.length === 1 ? next(declarations[0]) : undefined;
  }

  return undefined;
}
