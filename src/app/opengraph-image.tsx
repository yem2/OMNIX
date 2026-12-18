import { ImageResponse } from 'next/og';

export const alt = 'OMNIX — votre univers numérique';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 84, background: 'linear-gradient(135deg, #14152d 0%, #342268 54%, #087d9c 100%)', color: 'white', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 28, fontWeight: 700, opacity: 0.8 }}><div style={{ width: 16, height: 16, borderRadius: 20, background: '#40d9e5' }} /> Réseau · actualités · divertissement</div>
      <div style={{ marginTop: 28, fontSize: 100, fontWeight: 800, letterSpacing: '-5px' }}>OMNIX</div>
      <div style={{ marginTop: 12, fontSize: 34, opacity: 0.9 }}>Votre univers numérique</div>
      <div style={{ marginTop: 50, fontSize: 22, opacity: 0.7 }}>Le Cameroun et le monde, dans une seule app.</div>
    </div>, size,
  );
}
