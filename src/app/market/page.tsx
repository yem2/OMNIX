'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icons';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { E } from '@/lib/endpoints';
import { reportItem } from '@/components/report';

type Listing = { id: string; title: string; description?: string | null; price: number; currency: string; category: string; city?: string | null; condition?: string | null; photoUrl?: string | null; sellerId?: string | null; sellerName?: string | null; status?: string; mine?: boolean; createdAt?: string };
const CATS = ['Divers', 'Électronique', 'Mode', 'Maison', 'Véhicules', 'Services', 'Emploi', 'Immobilier', 'Loisirs'];

export default function Market() {
  const { user } = useRequireAuth();
  const router = useRouter();
  const [items, setItems] = useState<Listing[] | null>(null);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const [show, setShow] = useState(false);
  const [title, setTitle] = useState(''); const [desc, setDesc] = useState(''); const [price, setPrice] = useState(''); const [catN, setCatN] = useState('Divers'); const [city, setCity] = useState(''); const [photo, setPhoto] = useState('');
  const [busy, setBusy] = useState(false);

  // Annonces réelles (filtrage catégorie côté serveur) ; la recherche locale permet de
  // taper sans lancer une requête à chaque frappe.
  const load = useCallback(() => {
    setErr('');
    api<any>(E.marketListings, { query: { category: cat || undefined } })
      .then((r) => setItems(Array.isArray(r?.items) ? r.items : []))
      .catch((e: any) => { setItems([]); setErr('Marketplace indisponible : ' + (e?.message || 'erreur')); });
  }, [cat]);
  useEffect(() => { if (user) load(); }, [user, load]);
  const visible = (items || []).filter((l) => !q.trim() || (l.title + ' ' + (l.description || '')).toLowerCase().includes(q.trim().toLowerCase()));

  const create = async () => {
    setErr(''); setOk(''); setBusy(true);
    try {
      await api(E.marketListings, { method: 'POST', body: { title, description: desc || null, price: Number(price) || 0, category: catN, city: city || null, photoUrl: photo || null } });
      setTitle(''); setDesc(''); setPrice(''); setCity(''); setPhoto(''); setShow(false); setOk('Annonce publiée.'); load();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const remove = async (id: string) => {
    if (!window.confirm('Supprimer cette annonce ?')) return;
    try { await api(E.marketListing(id), { method: 'DELETE' }); load(); } catch (e: any) { setErr(e.message); }
  };
  const toggleSold = async (l: Listing) => {
    try { await api(E.marketListing(l.id), { method: 'PUT', body: { status: l.status === 'sold' ? 'active' : 'sold' } }); load(); } catch (e: any) { setErr(e.message); }
  };
  const contactSeller = async (listing: Listing) => {
    if (!listing.sellerId) { setErr('Le profil vendeur n’est pas disponible pour cette annonce.'); return; }
    try {
      const response: any = await api(E.conversations, { method: 'POST', body: { memberIds: [listing.sellerId], members: [{ id: listing.sellerId, firstName: listing.sellerName }] } });
      const conversationId = response?.id ?? response?.conversation?.id ?? response?.data?.id;
      if (conversationId) router.push(`/messages/${conversationId}`);
      else setErr('La conversation n’a pas pu être ouverte. Réessaie depuis la messagerie.');
    } catch (e: any) { setErr(e.message || 'Impossible de contacter le vendeur.'); }
  };

  if (!user) return null;
  return (
    <>
      <h1>Marketplace</h1>
      <p className="muted" style={{ fontSize: 13, marginTop: -4 }}>
        Petites annonces entre membres OMNIX. La mise en relation se fait par messagerie : aucun paiement n’est traité dans l’application.
      </p>
      <aside className="card" style={{ borderLeft: '3px solid var(--accent)', fontSize: 13 }} aria-label="Conseils de sécurité">
        <b>Achète et vends prudemment</b><ul style={{ margin: '6px 0 0', paddingLeft: 20 }}><li>Vérifie l’article et le vendeur avant tout paiement.</li><li>Privilégie une rencontre dans un lieu public et ne partage jamais de code confidentiel.</li><li>OMNIX ne conserve ni ne garantit les paiements entre membres.</li></ul>
      </aside>
      <button className="btn ghost" style={{ marginBottom: 12 }} onClick={() => { setShow((v) => !v); setOk(''); }}><Icon n="plus" size={18} /> Déposer une annonce</button>
      {show && (
        <div className="card" style={{ marginBottom: 12 }}>
          <h2>Nouvelle annonce</h2>
          <input placeholder="Titre de l’annonce" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="row">
            <input placeholder="Prix (0 = à discuter)" type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
            <select value={catN} onChange={(e) => setCatN(e.target.value)} style={{ maxWidth: 160 }}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
          <div className="row">
            <input placeholder="Ville / quartier (optionnel)" value={city} onChange={(e) => setCity(e.target.value)} />
            <input placeholder="URL d’une photo (optionnel)" value={photo} onChange={(e) => setPhoto(e.target.value)} />
          </div>
          <input placeholder="Description (optionnel)" value={desc} onChange={(e) => setDesc(e.target.value)} />
          <button className="btn" disabled={busy || !title.trim()} onClick={create}>{busy ? '…' : 'Publier'}</button>
        </div>
      )}
      {ok && <p className="muted">{ok}</p>}
      {err && <p className="err">{err}</p>}
      <div className="row" style={{ marginBottom: 10 }}>
        <input placeholder="Rechercher une annonce…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} style={{ maxWidth: 160 }}><option value="">Toutes</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      {items === null && <p className="muted">Chargement…</p>}
      {items && items.length === 0 && !err && <p className="muted">Aucune annonce pour l’instant.</p>}
      {items && items.length > 0 && visible.length === 0 && <p className="muted">Aucune annonce ne correspond à « {q} ».</p>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))' }}>
        {visible.map((l) => (
          <div key={l.id} className="chan" style={{ textAlign: 'left', justifyItems: 'stretch' }}>
            <span style={{ position: 'relative', display: 'block', width: '100%', aspectRatio: '4 / 3', background: 'var(--field)', borderRadius: 8, overflow: 'hidden' }}>
              {l.photoUrl ? <img src={l.photoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} /> : <span className="ph"><Icon n="store" size={30} /></span>}
              {l.status === 'sold' && <span style={{ position: 'absolute', top: 6, left: 6, fontSize: 10, fontWeight: 700, background: 'rgba(0,0,0,.7)', color: '#fff', borderRadius: 6, padding: '2px 6px' }}>VENDU</span>}
            </span>
            <b style={{ fontSize: 12.5, lineHeight: 1.25 }}>{l.title}</b>
            <small style={{ fontSize: 12, color: 'var(--txt)', fontWeight: 700 }}>{l.price ? `${l.price.toLocaleString('fr-FR')} ${l.currency}` : 'À discuter'}</small>
            <small style={{ fontSize: 11, color: 'var(--mut)' }}>{l.category}{l.city ? ` · ${l.city}` : ''}</small>
            {l.mine ? (
              <span className="row" style={{ gap: 6 }}>
                <button className="btn ghost" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => toggleSold(l)}>{l.status === 'sold' ? 'Rouvrir' : 'Marquer vendu'}</button>
                <button className="btn ghost" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => remove(l.id)}>Suppr.</button>
              </span>
            ) : <span className="row" style={{ gap: 6 }}>
              {l.sellerId && <button className="btn" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => void contactSeller(l)}>Contacter le vendeur</button>}
              <button className="btn ghost" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => void reportItem('listing', l.id)}>Signaler</button>
            </span>}
          </div>
        ))}
      </div>
    </>
  );
}
