import { ImageResponse } from 'next/og';

/** Icône d'application OMNIX (anneau dégradé + point en orbite), générée à la demande en PNG. */
export function logoPng(size: number) {
  const ring = size * 0.62; const w = size * 0.12; const dot = size * 0.1;
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, background: '#0b0b14', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
        <div style={{ width: ring, height: ring, borderRadius: '50%', background: 'linear-gradient(135deg,#8b2cf5,#00d4ff)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: ring - 2 * w, height: ring - 2 * w, borderRadius: '50%', background: '#0b0b14' }} />
        </div>
        <div style={{ position: 'absolute', top: size * 0.2, right: size * 0.2, width: dot, height: dot, borderRadius: '50%', background: '#18b6ff' }} />
      </div>
    ),
    { width: size, height: size },
  );
}
