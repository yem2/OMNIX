'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icons';
import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';

type Story = { id: string; titre: string; resume?: string; source: string; rubrique: string; url: string; image?: string | null; publie?: string | null; videoId?: string | null; type?: string };
const relative = (date?: string | null) => {
  if (!date) return '';
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000));
  if (!Number.isFinite(mins)) return '';
  if (mins < 60) return `${mins} min`;
  if (mins < 1440) return `${Math.floor(mins / 60)} h`;
  return `${Math.floor(mins / 1440)} j`;
};

export default function NewsHighlights() {
  const [items, setItems] = useState<Story[]>([]);
  const [updated, setUpdated] = useState('');
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await api<{ items?: Story[]; fetchedAt?: string }>(E.newsItems);
        if (!alive) return;
        const stories = Array.isArray(r?.items) ? r.items : [];
        setItems(stories);
        setUpdated(r?.fetchedAt || new Date().toISOString());
        setMessage(stories.length ? '' : 'Aucun flux d’actualité disponible pour le moment.');
      } catch {
        if (alive) setMessage('Impossible de charger les actualités. Réessayez dans quelques instants.');
      } finally { if (alive) setBusy(false); }
    };
    void load();
    const poll = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 5 * 60 * 1000);
    const visible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', visible);
    return () => { alive = false; clearInterval(poll); document.removeEventListener('visibilitychange', visible); };
  }, []);
  const videoPool = items.filter((item) => item.type === 'video' && item.videoId);
  const videos = [...new Map(videoPool.map((item) => [item.source, item])).values()].slice(0, 3);
  const articles = items.filter((item) => item.type !== 'video').slice(0, 4);
  return (
    <section className="home-news" aria-labelledby="home-news-title">
      <div className="home-news-heading">
        <div><span className="plans-eyebrow"><Icon n="news" size={15} /> INFO EN CONTINU</span><h2 id="home-news-title">Actualité récente</h2><p>Cameroun, Afrique et monde · reportages et articles des sources suivies</p></div>
        <Link href="/news" className="home-news-more">Toutes les actualités <Icon n="chevron" size={16} /></Link>
      </div>
      {videos.length > 0 && <div className="home-news-videos">{videos.map((item) => (
        <article className="home-news-video" key={item.id}>
          <div className="home-news-frame"><iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.videoId!)}?autoplay=1&mute=1&playsinline=1&rel=0`} title={`${item.source} — ${item.titre}`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
          <div className="home-news-copy"><b>{item.titre}</b><small>{item.source} · {item.rubrique}{relative(item.publie) ? ` · il y a ${relative(item.publie)}` : ''}</small><Link href="/news">Lire dans OMNIX</Link></div>
        </article>
      ))}</div>}
      {!!articles.length && <div className="home-news-list">{articles.map((item) => (
        <Link className="home-news-article" key={item.id} href="/news">
          {item.image && <img src={item.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
          <span><b>{item.titre}</b><small>{item.source} · {item.rubrique}{relative(item.publie) ? ` · il y a ${relative(item.publie)}` : ''}</small></span>
          <Icon n="chevron" size={16} />
        </Link>
      ))}</div>}
      {!items.length && (busy || message) && <p className="home-news-state">{busy ? 'Chargement des dernières informations…' : message}</p>}
      {updated && <small className="home-news-updated">Flux actualisés · {new Date(updated).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small>}
    </section>
  );
}
