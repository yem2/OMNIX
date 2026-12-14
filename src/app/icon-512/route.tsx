import { logoPng } from '@/lib/iconImage';
export const runtime = 'edge';
export function GET() { return logoPng(512); }
