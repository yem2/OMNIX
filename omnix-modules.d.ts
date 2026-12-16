// Déclarations de modules pour les fichiers .mjs partagés (hors de src/),
// importés depuis les route handlers Next via l'alias @root/*.
declare module '@root/server/router.mjs' {
  export interface OmniCtx {
    uid?: string;
    name?: string;
    avatar?: string;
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
