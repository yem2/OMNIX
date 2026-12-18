export interface Channel { id?: string; name: string; url: string; logo?: string | null; group?: string; owner?: boolean; ownerId?: string | null }
/** Parse une playlist M3U / M3U8 (#EXTINF). Seules les URL http(s) sont conservées. */
export function parseM3U(text: string): Channel[] {
  const out: Channel[] = []; let cur: Partial<Channel> | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim(); if (!l) continue;
    if (l.startsWith('#EXTINF')) {
      const attr = (k: string) => l.match(new RegExp(k + '="([^"]*)"', 'i'))?.[1];
      cur = { name: l.slice(l.lastIndexOf(',') + 1).trim() || attr('tvg-name') || 'Chaîne', logo: attr('tvg-logo'), group: attr('group-title') };
    } else if (!l.startsWith('#')) {
      if (/^https?:\/\//i.test(l)) out.push({ name: cur?.name || l, url: l, logo: cur?.logo, group: cur?.group || 'Autres' });
      cur = null;
    }
  }
  return out;
}
