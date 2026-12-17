declare module '@root/server/router.mjs' {
  export class ApiError extends Error { status: number }
  export function routeApi(method: string, path: string, context: any): Promise<unknown>;
}

declare module '@root/server/identity.mjs' {
  export function resolveIdentity(request: unknown): Promise<{
    uid?: string; name?: string; avatar?: string; username?: string;
    firstName?: string; lastName?: string; upstreamError?: boolean;
  }>;
}
