import { api } from '@/lib/api';
import { E } from '@/lib/endpoints';

/** Signale un contenu (post, reel, comment, user…). Chemin `report/{kind}/{id}` vu dans l'APK ; le champ `reason` est déduit. */
export async function reportItem(kind: string, id: string) {
  const reason = prompt('Motif du signalement (spam, harcèlement, contenu inapproprié…)');
  if (!reason?.trim()) return;
  try {
    if (kind === 'comment') await api(E.commentReport(id), { body: { reason: reason.trim() } });
    else await api(E.report(kind, id), { body: { reason: reason.trim() } });
    alert('Merci, le signalement a été envoyé.');
  } catch (e: any) { alert(e.message); }
}
