'use client';
import { useState } from 'react';
import Icon from '@/components/Icons';

export default function Artwork({ src, title, kind = 'film', ratio = '2 / 3' }: { src?: string | null; title: string; kind?: 'film' | 'music'; ratio?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`artwork artwork-${kind}`} style={{ aspectRatio: ratio }} aria-label={`Visuel de ${title}`}>
      {src && !failed ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : (
        <span className="artwork-fallback" aria-hidden="true"><Icon n={kind === 'music' ? 'music' : 'play'} size={30} /><b>{title.slice(0, 1).toLocaleUpperCase('fr')}</b></span>
      )}
    </span>
  );
}
