export class ApiError extends Error { status: number; }
export function routeApi(method: string, path: string, ctx: Record<string, any>): Promise<any>;
