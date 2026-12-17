import { logoPng } from '@/lib/iconImage';
export const runtime = 'nodejs';
export function GET() { return logoPng(512); }
