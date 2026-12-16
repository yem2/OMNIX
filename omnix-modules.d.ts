// Déclarations de modules pour les fichiers .mjs partagés (hors de src/),
// importés depuis les route handlers Next via l'alias @root/*.
declare module '@root/server/router.mjs' {
  export interface OmniCtx {
    uid?: string;
    name?: string;
    avatar?: string;
    identityError?: boolean;
    username?: string;
    firstName?: string;
    lastName?: string;
    contentType?: string;
    query?: Record<string, string>;
    text(): Promise<string>;
    raw(): Promise<Buffer>;
  }
  export function routeApi(method: string, path: string, ctx: OmniCtx): Promise<any>;
  export class ApiError extends Error {
    status: number;
    constructor(status: number, message: string);
  }
}

declare module '@root/server/identity.mjs' {
  export function resolveIdentity(req: {
    headers: { get(name: string): string | null };
  }): Promise<{ uid?: string; name?: string; avatar?: string; username?: string; firstName?: string; lastName?: string; upstreamError?: boolean }>;
  export function identityHealth(): Promise<{ ok: boolean; status: number; ms: number; host: string; error?: string }>;
}
