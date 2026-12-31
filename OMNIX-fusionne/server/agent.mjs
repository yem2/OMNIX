// OMNIX — Agent du Terminal CMD & d'OMNIX AI.
//
// Le terminal CMD ne se limite plus à une liste de commandes fermées : l'agent
// comprend le français (et l'anglais simple), choisit les actions à exécuter sur
// le store (outils : chaînes TV, demandes, annonces, réglages, VOD, musique,
// comptes, catalogue) puis répond en langage naturel avec le résultat réel.
//
// Aucune clé externe n'est requise : le moteur d'intentions + outils fonctionne
// seul. Si AI_API_URL/AI_API_KEY sont définis, le routeur peut compléter les
// réponses libres (hors action) avec le modèle — les ACTIONS, elles, restent
// exécutées localement et réellement.

/** Texte d'accueil / capacités de l'agent. */
export function agentCapabilities() {
  return [
    'Je suis l’agent OMNIX (console super-admin). Je comprends le langage naturel et j’agis pour de vrai :',
    '  • chaînes TV : lister / rechercher, ajouter (nom + URL + groupe), activer, désactiver, supprimer, trier A→Z',
    '  • santé : tester une chaîne ou tout le catalogue (working / broken)',
    '  • demandes de chaînes : lister, approuver (avec URL), refuser',
    '  • annonces : diffuser un message à tous les clients',
    '  • réglages : maintenance, inscriptions, bannière',
    '  • VOD / musique : lister, ajouter une œuvre archive.org, retirer',
    '  • comptes : lister, diagnostiquer, suspendre / rétablir un compte utilisateur (avec audit)',
    '  • catalogue : réinjecter les chaînes par défaut manquantes',
    '',
    'Parlez normalement, par exemple :',
    '  « combien de chaînes au catalogue ? »   « teste France 24 »   « désactive TF1 »',
    '  « ajoute la chaîne "Ma TV" https://exemple.com/live.m3u8 Sport »',
    '  « trie les chaînes par ordre alphabétique »   « diffuse une annonce "Maintenance" "Ce soir 22h" »',
    'Les commandes classiques (help, status, channels list…) restent aussi disponibles.',
  ].join('\n');
}

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Découpe une demande en plusieurs instructions (« A puis B », « A ; B », lignes). */
function splitInstructions(raw) {
  const out = [];
  const lines = String(raw).split(/\r?\n/);
  for (const line of lines) {
    const parts = line.split(/(?:;|\s+\bpuis\b\s+|\s+\bet ensuite\b\s+|\s+\bet aussi\b\s+|\s+\bet\s+(?=(?:ajoute|supprime|active|desactive|desactive|désactive|vérifie|verifie|teste|liste|montre|affiche|diffuse|approuve|refuse|trie|classe|active|désactive)\b))/i);
    for (const p of parts) if (p && p.trim()) out.push(p.trim());
  }
  return out.length ? out : [String(raw).trim()];
}

function stripQuotes(s) {
  return String(s || '').replace(/^["'«»“”\s]+|["'«»“”\s]+$/g, '').trim();
}

function cleanTarget(s) {
  return String(s || '')
    .replace(/\b(la\s+|une\s+|les\s+)?cha[iî]nes?\b/gi, ' ')
    .replace(/\b(le|la|les|l['’]|du|de|des|d['’]|un|une)\b/gi, ' ')
    .replace(/\b(nomm[ée]e?|appel[ée]e?|qui\s+s['’]appelle|intitul[ée]e?)\b/gi, ' ')
    .replace(/["'«»“”]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

/** Retrouve une chaîne dans le texte (nom complet, partiel, ou préfixe d'id). */
function detectChannel(text, all, normName) {
  const raw = String(text || '');
  const idTok = raw.split(/\s+/).find((t) => t.length >= 4 && all.some((c) => c.id === t || c.id.startsWith(t)));
  if (idTok) return all.find((c) => c.id === idTok || c.id.startsWith(idTok)) || null;
  const np = ' ' + normName(raw) + ' ';
  const sorted = [...all].sort((a, b) => String(b.name || '').length - String(a.name || '').length);
  for (const c of sorted) {
    const n = normName(c.name);
    if (n.length >= 2 && (' ' + n + ' ').length <= np.length && np.includes(' ' + n + ' ')) return c;
  }
  // Dernière chance : séquence de mots significative (ex. « france 24 »).
  const toks = normName(cleanTarget(raw)).split(/\s+/).filter((t) => t.length > 1);
  for (let len = Math.min(toks.length, 4); len >= 1; len--) {
    for (let i = 0; i + len <= toks.length; i++) {
      const seg = toks.slice(i, i + len).join(' ');
      const hit = all.map((c) => ({ c, n: normName(c.name) }))
        .filter((x) => x.n === seg || x.n.startsWith(seg + ' ') || x.n.endsWith(' ' + seg))
        .sort((a, b) => a.n.length - b.n.length)[0];
      if (hit) return hit.c;
    }
  }
  return null;
}

function extractUrl(text) {
  const m = String(text || '').match(/https?:\/\/[^\s"'`<>]+/i);
  return m ? m[0].replace(/[.,;:]+$/, '') : null;
}

function extractQuoted(text) {
  const m = String(text || '').match(/["«“]([^"»”]+)["»”]/);
  return m ? m[1].trim() : null;
}

function extractGroup(text) {
  const raw = String(text || '');
  let m = raw.match(/\b(?:groupe|group|cat[ée]gorie)\s*[:=]?\s*(?:"([^"]+)"|«([^»]+)»|([^\s,;]+(?:\s+[^\s,;]+){0,2}))/i);
  if (m) return stripQuotes(m[1] || m[2] || m[3]);
  return null;
}

function extractNameForAdd(text, url) {
  const raw = String(text || '');
  const q = extractQuoted(raw);
  if (q) return q;
  // « ajoute (la chaîne) NOM URL … »
  let before = url ? raw.slice(0, raw.indexOf(url)) : raw;
  before = before
    .replace(/^\s*(?:ajoute[rz]?|ajouter|add|cr[ée]e[rz]?|enregistre[rz]?|mets?|mettez|ins[èe]re[rz]?)\b/i, ' ')
    .replace(/\b(la\s+|une\s+|cette\s+)?cha[iî]ne(s)?\b/gi, ' ')
    .replace(/\b(nomm[ée]e?|appel[ée]e?|intitul[ée]e?)\b/gi, ' ')
    .replace(/\b(dans le groupe|groupe|cat[ée]gorie)\b.*$/i, ' ')
    .replace(/^(le|la|les|un|une|du|de|des|l['’]|d['’])\s+/i, '')
    .replace(/["'«»“”:,]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  // Retire un éventuel « flux », « url »
  before = before.replace(/\b(flux|url|stream|m3u8?|hls)\b\s*$/i, '').trim();
  return before || null;
}

function fmtChannelLine(c) {
  return `${c.active === false ? '○' : '●'}  [${c.group || 'Autres'}]  ${c.name}  (${String(c.id).slice(0, 8)})`;
}

function sortByName(list, normName) {
  return [...list].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base', numeric: true }));
}

function pct(list, key) {
  const counts = {};
  for (const c of list) { const k = c[key] || 'Autres'; counts[k] = (counts[k] || 0) + 1; }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
}

async function doStatus(store) {
  const [st, chs, settings] = await Promise.all([
    store.stats(), store.listChannels({ includeInactive: true }), store.getSettings(),
  ]);
  let music = [];
  try { music = await store.listMusic({ includeInactive: true }); } catch { music = []; }
  const active = chs.filter((c) => c.active !== false).length;
  const health = {};
  for (const c of chs) { const h = c.health || 'unknown'; health[h] = (health[h] || 0) + 1; }
  return [
    `Plateforme OMNIX — vue d’ensemble`,
    `  comptes : ${st.users ?? '—'}   conversations : ${st.conversations ?? '—'}   messages : ${st.messages ?? '—'}`,
    `  chaînes TV : ${chs.length} (${active} actives) — ${pct(chs, 'group') || 'aucune'}`,
    `  santé TV : ${Object.entries(health).map(([k, v]) => `${k} ${v}`).join(' · ') || '—'}`,
    `  VOD : ${st.vod ?? '—'} œuvres   musique : ${music.length} albums`,
    `  maintenance : ${settings.maintenance ? 'OUI' : 'non'}   inscriptions : ${settings.signupOpen === false ? 'fermées' : 'ouvertes'}`,
  ].join('\n');
}

async function listChannels(store, text, H) {
  const all = sortByName(await store.listChannels({ includeInactive: true }), H.normName);
  const t = norm(text);
  const groupM = String(text).match(/\b(?:groupe|group|cat[ée]gorie)\s*[:=]?\s*(?:"([^"]+)"|([^\s,;]+(?:\s+[^\s,;]+){0,2}))/i);
  let items = all;
  let label = 'toutes';
  if (groupM) {
    const g = H.normName(groupM[1] || groupM[2]);
    items = all.filter((c) => H.normName(c.group || 'Autres').includes(g));
    label = `groupe « ${stripQuotes(groupM[1] || groupM[2])} »`;
  } else {
    // Filtre libre : « chaînes france », « chaînes info », « chaînes sport »
    const stop = new Set(['liste', 'list', 'montre', 'affiche', 'quelles', 'quels', 'voir', 'donne', 'cherche', 'trouve',
      'chaines', 'chaine', 'chaines', 'tv', 'canal', 'canaux', 'catalogue', 'toutes', 'tous', 'les', 'des', 'de', 'du',
      'la', 'le', 'en', 'par', 'ordre', 'alphabetique', 'moi', 'stp', 'svp', 'please', 'show', 'channels', 'combien', 'y', 'a']);
    const words = norm(text).split(/[^a-z0-9+]+/).filter((w) => w && !stop.has(w) && w.length > 1);
    if (words.length) {
      const k = words.join(' ');
      const k2 = H.normName(k);
      items = all.filter((c) => H.normName(c.name).includes(k2) || H.normName(c.group).includes(k2));
      if (items.length) label = `« ${k} »`;
    }
  }
  if (!items.length) return { ok: true, output: `Aucune chaîne trouvée (${label}).` };
  const max = 60;
  const lines = items.slice(0, max).map(fmtChannelLine);
  if (items.length > max) lines.push(`… ${items.length - max} chaîne(s) de plus (affinez avec un nom ou un groupe)`);
  return { ok: true, output: `Chaînes TV (${items.length}, classées A→Z) :\n` + lines.join('\n') };
}

async function handleOne(store, ctx, part, H) {
  const raw = String(part || '').trim();
  if (!raw) return null;
  const t = norm(raw);
  const has = (...re) => re.some((r) => r.test(t));
  const all = async () => store.listChannels({ includeInactive: true });

  // --- Sécurité : jamais de divulgation de secrets / variables d'environnement ---
  if (/\b(env|environnement|printenv|process\.env|secrets?|cles? api|api[ _-]?key|tokens?|variables? d[' ]?environnement)\b/.test(t)) {
    return { ok: false, output: 'Refusé : je ne divulgue jamais les variables d’environnement ni les secrets de configuration.' };
  }

  // --- Politesse / identité ---
  if (/^(bonjour|salut|hello|bonsoir|coucou|hey)\b/.test(t) && t.split(/\s+/).length <= 4) {
    return { ok: true, output: 'Bonjour ! Je suis l’agent OMNIX. Dites-moi ce que vous voulez faire (chaînes TV, demandes, annonces, réglages, VOD…) — ou tapez « help » pour la liste.' };
  }
  if (/^(merci|thanks|nickel|parfait|super|ok merci)\b/.test(t) && t.split(/\s+/).length <= 4) {
    return { ok: true, output: 'Avec plaisir. Autre chose ?' };
  }
  if (has(/\bqui es[- ]tu\b/, /\bton nom\b/, /\bpresente[- ]toi\b/, /\bque (peux|sais)[- ]tu faire\b/, /\bpeux[- ]tu faire quoi\b/, /\bcapacites?\b/, /\btu sais faire quoi\b/, /\bcomment tu marches?\b/)) {
    return { ok: true, output: agentCapabilities() };
  }
  if (has(/^(aide|help|\?)$/, /\b(aide|help)[- ]moi\b/, /\bcommandes? disponibles?\b/)) {
    return { ok: true, output: agentCapabilities() };
  }
  if (has(/\bqui suis[- ]je\b/, /\bwhoami\b/)) {
    const ids = (process.env.ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
    return { ok: true, output: `uid=${ctx.uid || '—'}\nrole=super-admin\nadmin_user_ids=${ids.length ? ids.length + ' configuré(s)' : 'ouvert (mode démo)'}` };
  }

  // --- Commandes de facturation : modifient l'état serveur, pas seulement l'affichage ---
  if (has(/\b(paiements?|encaissements?|checkout)\b/) && has(/\b(monthly|mensuel|mensuelle|annual|annuel|annuelle|lifetime|a vie|à vie)\b/)) {
    const planId = /\b(monthly|mensuel|mensuelle)\b/.test(t) ? 'monthly' : /\b(annual|annuel|annuelle)\b/.test(t) ? 'annual' : 'lifetime';
    const disable = has(/\b(desactive[rz]?|désactive[rz]?|coupe[rz]?|ferme[rz]?|disable|off|bloque[rz]?)\b/);
    const enable = has(/\b(active[rz]?|activer|ouvre[rz]?|enable|on|autorise[rz]?)\b/) && !disable;
    const config = await store.docGet('site_config', 'plans');
    if (!Array.isArray(config?.items)) return { ok:false, output:'Aucun catalogue de formules enregistré. Enregistre d’abord les offres dans « Offres OMNIX+ ».' };
    if (!enable && !disable) {
      const p=config.items.find((x)=>x.id===planId);
      return { ok:true, output:`Paiements ${planId}: ${p?.active ? 'activés' : 'désactivés'}. Demande « active les paiements mensuels » ou « désactive les paiements mensuels » pour modifier.` };
    }
    const items=config.items.map((p)=>p.id===planId?{...p,active:enable}:p);
    if (!items.some((p)=>p.id===planId)) return { ok:false, output:`Formule ${planId} absente du catalogue.` };
    await store.docPut('site_config','plans',{...config,items,updatedAt:new Date().toISOString(),updatedBy:ctx.uid});
    await store.docPut('admin_audit',`payment-toggle-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,{actorId:ctx.uid,action:'toggle_plan_payments',planId,enabled:enable,at:new Date().toISOString()});
    return {ok:true,output:`✓ Paiements ${enable?'activés':'désactivés'} pour la formule ${planId}. Le serveur appliquera ce réglage à toute nouvelle session Checkout.`,action:{tool:'billing.plan.toggle',args:{planId,enabled:enable}}};
  }

  // --- Réglages (avant « active/désactive » pour « active les inscriptions ») ---
  if (has(/\bmaintenance\b/, /\binscriptions?\b/, /\bsignup\b/, /\bbanniere\b/, /\bbanner\b/)) {
    const on = has(/\b(active[rz]?|activer|mets?|mettre|passe[rz]?|allume[rz]?|ouvre[rz]?|enable|on)\b/) && !has(/\b(desactive[rz]?|desactiver|coupe[rz]?|ferme[rz]?|disable|off)\b/);
    const off = has(/\b(desactive[rz]?|desactiver|coupe[rz]?|ferme[rz]?|disable|off|sortir|sors?)\b/);
    if (!on && !off && has(/\b(show|montre|liste|affiche|etat|statut|voir|quels?)\b/)) {
      const st = await store.getSettings();
      return { ok: true, output: Object.entries(st).map(([k, v]) => `${k} = ${typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v)}`).join('\n') };
    }
    if (on || off) {
      const val = on && !off;
      const patch = {};
      const done = [];
      if (t.includes('maintenance')) { patch.maintenance = val; done.push(`maintenance = ${val ? 'on' : 'off'}`); }
      if (t.includes('inscription') || t.includes('signup')) { patch.signupOpen = val; done.push(`inscriptions = ${val ? 'ouvertes' : 'fermées'}`); }
      if (t.includes('banniere') || t.includes('banner')) { patch.broadcastBanner = val; done.push(`bannière = ${val ? 'on' : 'off'}`); }
      if (done.length) {
        await store.setSettings(patch);
        return { ok: true, output: '✓ ' + done.join(' · '), action: { tool: 'settings.set', args: patch } };
      }
    }
  }

  // --- Diffusion d'annonce ---
  if (has(/\b(diffuse[rz]?|diffuser|annonce[rz]?|annoncer|broadcast|previens?|prevenir|envoie[rz]? (un |une )?(message|annonce|notification))\b/) &&
      !has(/\b(liste|montre|affiche|voir)\b/)) {
    const qs = [...String(raw).matchAll(/["«“]([^"»”]+)["»”]/g)].map((m) => m[1].trim());
    let title = qs[0] || '';
    let body = qs[1] || '';
    if (!title) {
      const rest = raw.replace(/^\s*(?:diffuse[rz]?|diffuser|annonce[rz]?|annoncer|broadcast|previens?|prevenir|envoie[rz]?)\b/i, '')
        .replace(/\b(une?\s+)?(annonce|message|notification)\b/i, '')
        .replace(/^\s*(a|à|aux|pour)\s+(tous?|tout le monde|clients|utilisateurs)\b/i, '')
        .replace(/\b(a|à|aux|pour)\s+(tous?|tout le monde|clients|utilisateurs)\b/i, '')
        .trim();
      if (rest) { title = rest.slice(0, 120); body = rest; }
    }
    if (!title || !body) {
      return { ok: false, output: 'Usage : diffuse une annonce "Titre" "Message"  (ou : broadcast "Titre" "Message")' };
    }
    if (!qs[1]) body = body || title;
    const id = await store.createBroadcast({ title, body, authorId: ctx.uid });
    return { ok: true, output: `✓ Annonce diffusée à tous les clients : « ${title} » (${id})`, action: { tool: 'broadcast.create', args: { title, body } } };
  }

  // --- Demandes de chaînes ---
  if (has(/\b(demandes?|requetes?|requests?)\b/) && !has(/\b(cha[iî]ne)\s+demand/)) {
    const reqs = await store.listChannelRequests();
    if (has(/\b(approuve[rz]?|approuver|accepte[rz]?|accepter|valide[rz]?|valider)\b/)) {
      const idTok = String(raw).split(/\s+/).map((w) => w.replace(/[.,;:]/g, '')).find((w) => reqs.some((r) => r.id === w || r.id.startsWith(w)));
      let target = idTok ? reqs.find((r) => r.id === idTok || r.id.startsWith(idTok)) : null;
      if (!target) {
        const np = ' ' + norm(raw) + ' ';
        target = [...reqs].sort((a, b) => String(b.channel_name || '').length - String(a.channel_name || '').length)
          .find((r) => r.channel_name && np.includes(' ' + norm(r.channel_name) + ' '));
      }
      if (!target) return { ok: false, output: 'Demande introuvable : précisez l’identifiant ou le nom de la chaîne (ex. « approuve la demande 3f2a »).' };
      const url = extractUrl(raw) || target.requested_url || null;
      if (url) H.assertPublicHost(url);
      const r = await store.setChannelRequestStatus(target.id, 'approved', url ? { url } : {});
      return { ok: true, output: `✓ Demande approuvée : ${r.channel_name || r.id}${url ? ' → ' + url + ' (chaîne envoyée au demandeur)' : ''}`, action: { tool: 'requests.approve', args: { id: target.id, url } } };
    }
    if (has(/\b(refuse[rz]?|refuser|rejette[rz]?|rejeter|decline[rz]?)\b/)) {
      const idTok = String(raw).split(/\s+/).map((w) => w.replace(/[.,;:]/g, '')).find((w) => reqs.some((r) => r.id === w || r.id.startsWith(w)));
      let target = idTok ? reqs.find((r) => r.id === idTok || r.id.startsWith(idTok)) : null;
      if (!target) {
        const np = ' ' + norm(raw) + ' ';
        target = [...reqs].sort((a, b) => String(b.channel_name || '').length - String(a.channel_name || '').length)
          .find((r) => r.channel_name && np.includes(' ' + norm(r.channel_name) + ' '));
      }
      if (!target) return { ok: false, output: 'Demande introuvable : précisez l’identifiant ou le nom de la chaîne.' };
      await store.setChannelRequestStatus(target.id, 'rejected', {});
      return { ok: true, output: `✓ Demande refusée : ${target.channel_name || target.id}`, action: { tool: 'requests.reject', args: { id: target.id } } };
    }
    const filter = has(/\ben attente\b|\bpending\b/) ? 'pending' : has(/\bapprouvees?\b|\bapproved\b/) ? 'approved' : has(/\brefusees?\b|\brejected\b/) ? 'rejected' : null;
    const items = filter ? reqs.filter((r) => String(r.status || 'pending').toLowerCase() === filter) : reqs;
    if (!items.length) return { ok: true, output: filter ? `Aucune demande « ${filter} ».` : 'Aucune demande de chaîne.' };
    return { ok: true, output: `Demandes de chaînes (${items.length}) :\n` + items.slice(0, 50).map((r) => `${r.id}  [${r.status || 'pending'}]  ${r.channel_name || '—'}${r.requested_url ? '  ' + r.requested_url : ''}${r.requester_id ? '  (par ' + String(r.requester_id).slice(0, 8) + ')' : ''}`).join('\n') };
  }

  // --- Tri alphabétique explicite ---
  if (has(/\b(trie[rz]?|trier|classe[rz]?|classer|ordonne[rz]?|ordonner|alphabetique|alphabetiquement|sort)\b/) && has(/\b(cha[iî]nes?|tv|catalogue|liste)\b/)) {
    const n = typeof store.sortChannelsAlphabetically === 'function'
      ? await store.sortChannelsAlphabetically()
      : (await store.listChannels({ includeInactive: true })).length;
    return { ok: true, output: `✓ ${n} chaîne(s) classée(s) par ordre alphabétique (A→Z).`, action: { tool: 'channels.sort', args: {} } };
  }

  // --- Synchronisation du catalogue par défaut ---
  if (has(/\b(synchronise[rz]?|synchroniser|resynchronise[rz]?|sync|reinitialise[rz]?|reinjecte[rz]?|restaure[rz]?)\b/) && has(/\b(catalogue|catalog|cha[iî]nes?|defaut|defaut)\b/)) {
    const existing = await store.listChannels({ includeInactive: true });
    const have = new Set(existing.map((c) => c.playUrl));
    const missing = (H.DEFAULT_CHANNELS || []).filter((c) => !have.has(c.playUrl));
    const added = missing.length ? await store.bulkCreateChannels(missing) : 0;
    return { ok: true, output: added ? `✓ ${added} chaîne(s) du catalogue par défaut ajoutée(s).` : 'Catalogue déjà complet.', action: { tool: 'catalog.sync', args: {} } };
  }

  // --- Ajout de chaîne ---
  if (has(/\b(ajoute[rz]?|ajouter|add|enregistre[rz]?|enregistrer|ins[èe]re[rz]?|cree[rz]?|creer|nouvelle cha[iî]ne)\b/) &&
      (extractUrl(raw) || has(/\b(cha[iî]ne|canal|tv|flux|stream|m3u8?)\b/))) {
    const url = extractUrl(raw);
    if (!url) {
      return { ok: false, output: 'Il me manque l’URL du flux. Exemple : « ajoute la chaîne "Ma TV" https://exemple.com/live.m3u8 Sport ».' };
    }
    const name = extractNameForAdd(raw, url);
    if (!name) return { ok: false, output: 'Il me manque le nom de la chaîne. Exemple : « ajoute la chaîne "Ma TV" https://exemple.com/live.m3u8 Sport ».' };
    let grp = extractGroup(raw) || 'Autres';
    if (grp === 'Autres') {
      // « ajoute la chaîne "Nom" https://… Sport » → groupe = mot(s) après l'URL
      const tail = raw.slice(raw.indexOf(url) + url.length).replace(/^[\s,:;]+/, '').trim();
      if (tail && tail.length <= 40 && !/^https?:\/\//i.test(tail)) grp = stripQuotes(tail).replace(/\s+/g, ' ').slice(0, 40) || 'Autres';
    }
    const ch = await store.createChannel(H.cleanChannelInput({ name, playUrl: url, group: grp }));
    // Satisfait automatiquement les demandes en attente portant ce nom (même logique que l'API admin).
    try {
      const pending = (await store.listChannelRequests()).filter((r) => r.status === 'pending');
      for (const r of pending) {
        const a = H.normName(r.channel_name); const b = H.normName(ch.name);
        if (a && (a === b || (a.length >= 3 && b.startsWith(a)))) await store.setChannelRequestStatus(r.id, 'approved', { url: ch.playUrl });
      }
    } catch {}
    return { ok: true, output: `✓ Chaîne ajoutée : ${ch.name} [${ch.group}] (${ch.id})\n  ${ch.playUrl}`, action: { tool: 'channels.add', args: { name: ch.name, group: ch.group, url: ch.playUrl } } };
  }

  // --- Suppression de chaîne ---
  if (has(/\b(supprime[rz]?|supprimer|retire[rz]?|retirer|enleve[rz]?|enlever|efface[rz]?|effacer|remove|delete)\b/)) {
    const allCh = await all();
    const target = detectChannel(raw, allCh, H.normName) || (() => { const k = cleanTarget(raw.replace(/^\s*\S+\s+/, '')); return k ? allCh.find((c) => H.normName(c.name) === H.normName(k)) : null; })();
    if (!target) return { ok: false, output: 'Chaîne introuvable : précisez son nom (ex. « supprime la chaîne TF1 »).' };
    await store.deleteChannel(target.id);
    return { ok: true, output: `✓ Chaîne supprimée : ${target.name}`, action: { tool: 'channels.delete', args: { id: target.id } } };
  }

  // --- Activer / désactiver une chaîne ---
  if (has(/\b(desactive[rz]?|desactiver|coupe[rz]?|couper|off|disable|masque[rz]?)\b/)) {
    const allCh = await all();
    const target = detectChannel(raw, allCh, H.normName) || allCh.find((c) => H.normName(cleanTarget(raw.split(/\s+/).slice(2).join(' '))) === H.normName(c.name));
    if (!target) return { ok: false, output: 'Chaîne introuvable : précisez son nom (ex. « désactive la chaîne TF1 »).' };
    const ch = await store.updateChannel(target.id, { active: false });
    return { ok: true, output: `✓ Chaîne désactivée : ${ch.name}`, action: { tool: 'channels.disable', args: { id: target.id } } };
  }
  if (has(/\b(active[rz]?|activer|allume[rz]?|allumer|enable|rallume[rz]?)\b/)) {
    const allCh = await all();
    const target = detectChannel(raw, allCh, H.normName);
    if (!target) return { ok: false, output: 'Chaîne introuvable : précisez son nom (ex. « active la chaîne TF1 »).' };
    const ch = await store.updateChannel(target.id, { active: true });
    return { ok: true, output: `✓ Chaîne activée : ${ch.name}`, action: { tool: 'channels.enable', args: { id: target.id } } };
  }

  // --- Santé / test de flux ---
  if (has(/\b(verifie[rz]?|verifier|teste[rz]?|tester|sonde[rz]?|sonder|check|controle[rz]?|sante|health|fonctionne(nt)?|marche(nt)?)\b/) && has(/\b(cha[iî]nes?|flux|tv|canal|catalogue|toutes?|tous)\b/) && !has(/\b(inscription|maintenance|banniere)\b/)) {
    const allCh = await all();
    const wantsAll = has(/\b(toutes?|tous|tout le catalogue|le catalogue|ensemble|global)\b/) || /\btoutes les chaines\b/.test(t);
    if (wantsAll || (!detectChannel(raw, allCh, H.normName) && has(/\b(cha[iî]nes?|catalogue|toutes?|tous)\b/))) {
      const sum = await store.checkAllChannelHealth({ budgetMs: 6500 });
      const remain = Number(sum.remaining) || 0;
      return { ok: true, output: `Sonde : ${sum.checked} chaîne(s) testée(s) — working ${sum.working || 0} · broken ${sum.broken || 0}` + (remain ? ` · ${remain} restante(s) (relancez pour poursuivre)` : ''), action: { tool: 'channels.healthAll', args: { checked: sum.checked } } };
    }
    const target = detectChannel(raw, allCh, H.normName);
    if (!target) return { ok: false, output: 'Chaîne introuvable : donnez son nom (ex. « teste France 24 ») ou « vérifie toutes les chaînes ».' };
    const ch = await store.checkChannelHealth(target.id);
    return { ok: ch.health === 'working', output: `${ch.health === 'working' ? '✓' : '✗'} ${ch.name} → ${ch.health}${ch.lastError ? ' (' + ch.lastError + ')' : ''}`, action: { tool: 'channels.health', args: { id: target.id, health: ch.health } } };
  }

  // --- VOD ---
  if (has(/\b(vod|films?|film|oeuvres?|œuvres?|series?|serie|anime|documentaires?|classiques?)\b/)) {
    if (has(/\b(ajoute[rz]?|ajouter|add|nouvelle? oeuvre|nouveau film)\b/) && has(/\b(archive(\.org)?|archiveid|identifiant)\b/)) {
      const arch = (String(raw).match(/(?:archive(?:\.org)?|archiveid|identifiant)\s*[:=]?\s*([A-Za-z0-9._-]{2,160})/i)?.[1]) || extractUrl(raw)?.match(/archive\.org\/(?:details|download)\/([A-Za-z0-9._-]+)/)?.[1] || extractQuoted(raw);
      const title = extractQuoted(raw) || extractNameForAdd(raw.replace(/(?:archive(?:\.org)?|archiveid|identifiant)\s*[:=]?\s*[A-Za-z0-9._-]+/i, ''), null);
      if (!arch || !title) return { ok: false, output: 'Usage : « ajoute le film "Titre" archive:identifiant » (identifiant archive.org, ex. his_girl_friday).' };
      if (!/^[A-Za-z0-9._-]{2,160}$/.test(arch)) return { ok: false, output: 'Identifiant archive.org invalide.' };
      const catM = raw.match(/cat[ée]gorie\s*[:=]?\s*(?:"([^"]+)"|([^\s,;]+(?:\s+[^\s,;]+)?))/i);
      const category = H.VOD_CATEGORIES.includes(stripQuotes(catM?.[1] || catM?.[2] || '')) ? stripQuotes(catM?.[1] || catM?.[2]) : 'Films';
      const v = await store.createVod(H.cleanVodInput({ archiveId: arch, title, category, kind: category === 'Séries' ? 'series' : 'movie' }));
      return { ok: true, output: `✓ Œuvre ajoutée à la VOD : ${v.title} [${v.category}] (${v.archiveId})`, action: { tool: 'vod.add', args: { id: v.id, title: v.title } } };
    }
    if (has(/\b(supprime[rz]?|retire[rz]?|enleve[rz]?)\b/)) {
      const items = await store.listVod({ includeInactive: true });
      const target = detectVod(raw, items) || items.find((v) => norm(raw).includes(norm(v.title)));
      if (!target) return { ok: false, output: 'Œuvre VOD introuvable : précisez son titre.' };
      await store.deleteVod(target.id);
      return { ok: true, output: `✓ Œuvre retirée de la VOD : ${target.title}`, action: { tool: 'vod.remove', args: { id: target.id } } };
    }
    if (has(/\b(liste[rz]?|lister|montre[rz]?|affiche[rz]?|quelles?|quels?|voir|combien)\b/) || t.split(/\s+/).length <= 3) {
      const catM = raw.match(/cat[ée]gorie\s*[:=]?\s*(?:"([^"]+)"|([^\s,;]+(?:\s+[^\s,;]+)?))/i);
      const items = await store.listVod({ includeInactive: true, category: catM ? stripQuotes(catM[1] || catM[2]) : undefined });
      if (!items.length) return { ok: true, output: 'Aucune œuvre VOD.' };
      return { ok: true, output: `VOD (${items.length}) :\n` + items.slice(0, 60).map((v) => `${v.active === false ? '○' : '●'}  [${v.category}]  ${v.title}${v.year ? ' (' + v.year + ')' : ''}  —  ${v.archiveId}`).join('\n') + (items.length > 60 ? `\n… ${items.length - 60} de plus` : '') };
    }
  }

  // --- Musique ---
  if (has(/\b(musique|musiques|albums?|audio)\b/) && has(/\b(liste[rz]?|lister|montre[rz]?|affiche[rz]?|quels?|quelles?|voir|combien)\b/)) {
    const items = await store.listMusic({ includeInactive: true });
    if (!items.length) return { ok: true, output: 'Aucun album de musique.' };
    return { ok: true, output: `Musique (${items.length}) :\n` + items.slice(0, 60).map((m) => `${m.active === false ? '○' : '●'}  [${m.category}]  ${m.title}${m.artist ? ' — ' + m.artist : ''}  (${m.archiveId})`).join('\n') };
  }

  // --- Diagnostic et maintenance de comptes depuis le terminal admin ---
  if (has(/\b(compte|utilisateur|client)\b/) && has(/\b(diagnostique[rz]?|diagnostic|detail|details|fiche|suspend\w*|bloque\w*|retablis|retablir|reactive\w*|restaure\w*)\b/)) {
    const users = await store.listUsers(); // exclut les UID super-admin côté store
    const quoted = extractQuoted(raw);
    let token = raw.match(/\b(?:uid|id)\s*[:=]?\s*([A-Za-z0-9_-]{5,})/i)?.[1] || quoted;
    if (!token) {
      token = raw.replace(/(?:motif|raison)\s*[:=]?.*$/i,'').replace(/\b(compte|utilisateur|client|diagnostique[rz]?|diagnostic|detail|details|fiche|suspend\w*|suspension|bloque\w*|retablis|retablir|reactive[rz]?|restaure[rz]?|le|la|les|de|du|des|pour|sur|l['’])\b/gi,' ').trim();
    }
    const key=norm(token);
    const matches=users.filter((u)=>String(u.id).toLowerCase().startsWith(String(token||'').toLowerCase()) || norm(u.username)===key || norm([u.firstName,u.lastName].filter(Boolean).join(' '))===key);
    if(matches.length!==1) return {ok:false,output:matches.length>1?'Plusieurs comptes correspondent. Précise l’UID exact ou le nom complet.':'Compte client introuvable. Précise l’UID, le nom complet ou le nom d’utilisateur.'};
    const target=matches[0];
    const wantsSuspend=has(/\b(suspend\w*|suspension|bloque\w*)\b/) && !has(/\b(retablis|retablir|reactive[rz]?|restaure[rz]?)\b/);
    const wantsRestore=has(/\b(retablis|retablir|reactive[rz]?|restaure[rz]?)\b/);
    if(wantsSuspend || wantsRestore){
      const reasonMatch=raw.match(/(?:motif|raison)\s*[:=]?\s*(?:"([^"]+)"|«([^»]+)»|(.+))$/i);
      const reason=(reasonMatch?.[1]||reasonMatch?.[2]||reasonMatch?.[3]||'').trim().slice(0,500);
      if(wantsSuspend&&!reason) return {ok:false,output:'Pour suspendre, indique un motif explicite (ex. : suspendre le compte <UID> motif « abus signalé »).'};
      const control=await store.setAccountControl(target.id,{suspended:wantsSuspend,reason,until:null},ctx.uid);
      await store.docPut('admin_audit',`terminal-account-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,{actorId:ctx.uid,targetId:target.id,action:wantsSuspend?'suspend_account':'restore_account',reason:control.reason||null,at:new Date().toISOString()});
      return {ok:true,output:`✓ Compte ${target.username||String(target.id).slice(0,8)} ${wantsSuspend?'suspendu':'rétabli'} côté serveur.${wantsSuspend?` Motif : ${control.reason}`:''}`,action:{tool:'account.control',args:{targetId:target.id,suspended:wantsSuspend}}};
    }
    const detail=await store.getAdminUserDetail(target.id);
    if(!detail) return {ok:false,output:'Dossier utilisateur indisponible.'};
    await store.docPut('admin_audit',`terminal-account-view-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,{actorId:ctx.uid,targetId:target.id,action:'terminal_view_diagnostic',at:new Date().toISOString()});
    return {ok:true,output:`Diagnostic de ${detail.user?.username||String(target.id).slice(0,8)}\nCompte : ${detail.control?.suspended?'suspendu':'non suspendu'}\nOMNIX+ : ${detail.subscription?.status||detail.subscription?.plus_status||'aucun abonnement trouvé'}\nAppareils actifs : ${detail.activeDevices??0}\nAppareils enregistrés : ${detail.devices?.length??0}\nActivités média consignées : ${detail.mediaActivity?.length??0}\nConversations : ${detail.usage?.conversations??0}\nMessages privés et contenu vidéo non affichés.`,action:{tool:'account.diagnostic',args:{targetId:target.id}}};
  }

  // --- Questions de comptage (« combien de chaînes ? », « combien d'utilisateurs ? ») ---
  if (/\bcombien\b/.test(t) && has(/\b(cha[iî]nes?|chaines?|tv|catalogue|canaux?|canal)\b/)) {
    const chs = await store.listChannels({ includeInactive: true });
    const active = chs.filter((c) => c.active !== false).length;
    return { ok: true, output: `${chs.length} chaîne(s) au catalogue (${active} actives, ${chs.length - active} désactivées).\nPar groupe : ${pct(chs, 'group') || '—'}` };
  }
  if (/\bcombien\b/.test(t) && has(/\b(utilisateurs?|clients?|comptes?|membres?)\b/)) {
    const users = await store.listUsers();
    return { ok: true, output: `${users.length} compte(s) enregistré(s).` };
  }
  if (/\bcombien\b/.test(t) && has(/\b(vod|films?|oeuvres?|œuvres?)\b/)) {
    const items = await store.listVod({ includeInactive: true });
    return { ok: true, output: `${items.length} œuvre(s) VOD.\nPar catégorie : ${pct(items.map((v) => ({ g: v.category })), 'g') || '—'}` };
  }

  // --- Utilisateurs / statistiques ---
  if (has(/\b(utilisateurs?|clients?|comptes?|membres?)\b/) && has(/\b(liste[rz]?|lister|montre[rz]?|affiche[rz]?|quels?|qui|combien|voir)\b/)) {
    const users = await store.listUsers();
    if (!users.length) return { ok: true, output: 'Aucun utilisateur enregistré.' };
    return { ok: true, output: `Utilisateurs (${users.length}) :\n` + users.slice(0, 100).map((u) => `${String(u.id).slice(0, 8)}  ${[u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || '—'}  (${u.conversations ?? 0} conv.)`).join('\n') + (users.length > 100 ? `\n… ${users.length - 100} de plus` : '') };
  }
  if (has(/\b(statut|status|etat|statistiques?|stats|situation|vue d[' ]?ensemble|resume|bilan)\b/)) {
    return { ok: true, output: await doStatus(store) };
  }

  // --- Historique / boîte agent ---
  if (has(/\b(historique|history)\b/)) {
    const hist = await store.docList('admin_cmd');
    hist.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return { ok: true, output: hist.slice(0, 25).reverse().map((h) => `${h.at || ''}  ${h.cmd}`).join('\n') || 'Aucun historique.' };
  }
  if (has(/\b(inbox|boite (a|aux) messages?|messages? (de|a) l[' ]?agent)\b/)) {
    const docs = await store.docList('agent_inbox');
    docs.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    return { ok: true, output: docs.length ? docs.slice(-30).map((d) => `${d.at || ''}  Vous : ${d.message}\n${d.reply ? '         Agent : ' + String(d.reply).split('\n').join('\n                 ') : ''}`).join('\n') : 'Aucun message à l’agent.' };
  }

  // --- Liste / recherche de chaînes ---
  if (has(/\b(cha[iî]nes?|chaine|tv|canaux|canal|catalogue)\b/)) {
    if (has(/\b(liste[rz]?|lister|ls|montre[rz]?|afficher|affiche[rz]?|quelles?|quels?|voir|donne[rz]?|cherche[rz]?|trouve[rz]?|combien|channel)\b/) || t.split(/\s+/).length <= 3) {
      if (/\bcombien\b/.test(t)) {
        const chs = await store.listChannels({ includeInactive: true });
        return { ok: true, output: `${chs.length} chaîne(s) au catalogue (${chs.filter((c) => c.active !== false).length} actives).` };
      }
      return await listChannels(store, raw, H);
    }
  }

  return null;
}

function detectVod(raw, items) {
  const n = norm(raw);
  return [...items].sort((a, b) => String(b.title || '').length - String(a.title || '').length)
    .find((v) => v.title && n.includes(norm(v.title)));
}

/**
 * Point d'entrée de l'agent : comprend une demande en langage naturel, exécute
 * les actions réelles sur le store et renvoie { ok, output, actions }.
 * Renvoie `null` si la phrase ne correspond à AUCUNE intention (le routeur peut
 * alors répondre via le modèle externe s'il est configuré).
 *
 * @param {any} store  store OMNIX (MemoryStore / PgStore)
 * @param {{ uid?: string }} ctx
 * @param {string} text
 * @param {{ cleanChannelInput: Function, assertPublicHost: Function, cleanVodInput: Function, normName: Function, DEFAULT_CHANNELS?: any[], VOD_CATEGORIES?: string[] }} H
 */
/** Actions à fort impact : jamais exécutées sans confirmation explicite. */
function isSensitive(part) {
  const t = norm(part);
  if (/\b(supprime[rz]?|supprimer|efface[rz]?|effacer|delete|remove)\b/.test(t) && /\b(cha[iî]ne|vod|film|s[ée]rie|oeuvre|œuvre|album|musique|compte|utilisateur|demande)\b/.test(t)) return true;
  if (/\b(retire[rz]?|retirer|enleve[rz]?|enlever)\b/.test(t) && /\b(vod|film|oeuvre|œuvre|album|musique)\b/.test(t)) return true;
  if (/\b(suspend\w*|bloque[rz]?|bloquer)\b/.test(t) && /\b(compte|utilisateur|client)\b/.test(t)) return true;
  if (/\b(diffuse[rz]?|diffuser|broadcast|annonce[rz]?|annoncer|previens?|prevenir)\b/.test(t) && !/\b(liste|montre|affiche|voir)\b/.test(t)) return true;
  if (/\bmaintenance\b/.test(t) && /\b(active[rz]?|activer|mets?|mettre|passe[rz]?|allume[rz]?|enable|on)\b/.test(t) && !/\b(desactive[rz]?|desactiver|coupe[rz]?|off)\b/.test(t)) return true;
  return false;
}

const PENDING = 'agent_pending';
const pendingId = (ctx) => 'uid-' + String(ctx?.uid || 'anonymous');

/**
 * Exécute une demande. Les actions sensibles sont mises en attente et ne
 * s'exécutent qu'après une réponse explicite « oui » ; « non » les annule.
 */
export async function runAgent(store, ctx, text, H) {
  const raw = String(text || '').trim();
  if (!raw) return null;

  // 1) Réponse à une confirmation en attente.
  const tn = norm(raw).replace(/[.!?\s]+$/g, '');
  if (/^(oui|ok|confirme[rz]?|je confirme|valide|go|vas[- ]y|c est bon)$/.test(tn) || /^(non|annule[rz]?|annulation|stop|laisse tomber)$/.test(tn)) {
    const pend = await store.docGet(PENDING, pendingId(ctx));
    if (!pend || !pend.part) return { ok: false, output: 'Aucune action en attente de confirmation.' };
    await store.docDelete(PENDING, pendingId(ctx));
    if (/^(non|annule|annuler|annulez|annulle|stop|laisse)/.test(tn)) {
      return { ok: true, output: `Action annulée : « ${pend.part} ».` };
    }
    const r = await handleOne(store, ctx, pend.part, H);
    if (!r) return { ok: false, output: 'Action en attente non reconnue, rien n’a été exécuté.' };
    return { ok: r.ok !== false, output: r.output || '', actions: r.action ? [r.action] : (r.actions || []) };
  }

  const parts = splitInstructions(raw);
  const outs = []; const actions = []; let okAll = true; let handled = false;
  for (const part of parts) {
    if (isSensitive(part)) {
      await store.docPut(PENDING, pendingId(ctx), { part, at: new Date().toISOString() });
      handled = true;
      outs.push(`⚠ Action sensible en attente : « ${part} ».\n  Réponds « oui » pour l’exécuter, ou « non » pour l’annuler.`);
      break;
    }
    let r = null;
    try { r = await handleOne(store, ctx, part, H); }
    catch (e) {
      if (e && e.status && e.status < 500) { outs.push('✗ ' + (e.message || 'Action refusée')); okAll = false; handled = true; continue; }
      throw e;
    }
    if (r) {
      handled = true;
      if (r.ok === false) okAll = false;
      if (r.output) outs.push(r.output);
      if (r.action) actions.push(r.action);
      if (Array.isArray(r.actions)) actions.push(...r.actions);
    }
  }
  if (!handled) return null;
  return { ok: okAll, output: outs.join('\n'), actions };
}

export { norm as agentNorm };


// ============================================================================
// Agent PUBLIC (page OMNIX AI /ai) — lecture seule, aucune action d'admin.
// Comprend les questions courantes, interroge le catalogue réel (chaînes, VOD)
// et répond en français ; sinon renvoie `null` pour laisser le guide local.
// ============================================================================
export async function runPublicAgent(store, text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const t = norm(raw);
  const has = (...re) => re.some((r) => r.test(t));

  // Sécurité : aucune divulgation de configuration interne.
  if (has(/\b(env|environnement|printenv|process\.env|secrets?|api[ _-]?key|cles? api|token|mot de passe admin)\b/)) {
    return { ok: false, output: 'Je ne peux pas partager la configuration interne. Je suis là pour t’aider à utiliser OMNIX (TV, VOD, musique, messages, publications…).' };
  }
  if (has(/\b(admin|super[- ]?admin|console|terminal cmd)\b/) && has(/\b(qui|comment|acces?|acceder|entrer|ouvrir)\b/)) {
    return { ok: true, output: 'L’assistant OMNIX et la console Super Admin sont réservés aux administrateurs de la plateforme (onglet « Super Admin » du menu). En tant qu’utilisateur, tu disposes de la TV en direct, de la VOD, de la musique, des messages, des appels et des publications.' };
  }
  // Chaînes TV : recherche / liste / disponibilité
  const COUNTRY_HINTS = {
    afrique: ['Afrique'], africaine: ['Afrique'], africaines: ['Afrique'], africain: ['Afrique'], panafricain: ['Afrique'], panafricaine: ['Afrique'],
    cameroun: ['Cameroun'], camerounaise: ['Cameroun'], camerounaises: ['Cameroun'],
    senegal: ['Sénégal'], senegalaise: ['Sénégal'], senegalaises: ['Sénégal'],
    ivoire: ['Côte d’Ivoire', "Côte d'Ivoire"], ivoirienne: ['Côte d’Ivoire', "Côte d'Ivoire"], ivoiriennes: ['Côte d’Ivoire', "Côte d'Ivoire"],
    congo: ['Congo'], congolaise: ['Congo'], congolaises: ['Congo'],
    nigeria: ['Nigeria'], nigeriane: ['Nigeria'], nigerianes: ['Nigeria'], nigerian: ['Nigeria'],
    ghana: ['Ghana'], ghaneenne: ['Ghana'], benin: ['Bénin'], beninoise: ['Bénin'],
    burkina: ['Burkina'], malienne: ['Mali'], mali: ['Mali'], guinee: ['Guinée'], guineenne: ['Guinée'],
    togolaise: ['Togo'], togo: ['Togo'], niger: ['Niger'], ethiopie: ['Éthiopie'], kenya: ['Kenya'],
    ouganda: ['Ouganda'], rwanda: ['Rwanda'], tanzanie: ['Tanzanie'], zambie: ['Zambie'],
    mozambique: ['Mozambique'], angola: ['Angola'], maroc: ['Maroc'], marocaine: ['Maroc'], algerie: ['Algérie'],
    tunisie: ['Tunisie'], egypte: ['Égypte'], libye: ['Libye'], somalie: ['Somalie'], tchad: ['Tchad'],
    soudan: ['Soudan'], mauritanie: ['Mauritanie'], gambie: ['Gambie'], cap: ['Cap-Vert'], namibie: ['Namibie'],
    malawi: ['Malawi'], zimbabwe: ['Zimbabwe'], afrique_du_sud: ['Afrique du Sud'], sudafricaine: ['Afrique du Sud'],
  };
  // Mots-clés complémentaires (les chaînes ne portent pas toujours leur pays dans le nom).
  // On s'appuie sur l'hébergeur du flux, très discriminant, et jamais sur un nom qui
  // indique déjà un autre pays (ex. « Dream Channel » ≠ « Dream TV (Ouganda) »).
  const COUNTRY_CLUES = {
    Cameroun: { host: /\.cm(\/|:|$)|it-innov\.com/i, name: /crtv|cam ?10|kemet|tr24|allo cin|for you tv|laura dave|dream channel|ctv afrique|balafon|afrique54|afrique media/i },
    'Côte d’Ivoire': { host: /panaccess\.com\/HLS\/RTVC|evrideo\.tv|albayane\.ci|7info\.net|kaltura\.com\/p\/6234172|rticdn|voozmedia/i, name: /ivoire|\b7 info\b|\brti\b|reflet|rtvc|albayane|champion tv|g-eye|serie max|a12 tv/i },
    Sénégal: { host: /sen-gt\.com|gmstv|asfiyahi|itv_senegal|playerlive\.nl/i, name: /sénégal|senegal/i },
    Nigeria: { host: /wazobia\.live|soundcity|gridpapaservers|acnlive|acnn/i, name: /nigeria/i },
    Ghana: { host: /gtvghana/i, name: /ghana/i },
    Kenya: { host: /kamemetv|geyetv|royalmedia|pppfan|akilikids/i, name: /kenya/i },
    'RD Congo': { host: /berosat\.live|evi-tv\.com/i, name: /rd congo/i },
    'Afrique du Sud': { host: /bokradio/i, name: /afrique du sud/i },
    Maroc: { host: /easybroadcast\.io|cdnsun|chadatv/i, name: /maroc/i },
  };
  const countryHits = (() => {
    const toks = t.split(/[^a-z0-9]+/).filter(Boolean);
    const out = new Set();
    for (const w of toks) if (COUNTRY_HINTS[w]) for (const c of COUNTRY_HINTS[w]) out.add(c);
    return [...out];
  })();
  const asksChannels = has(/\b(cha[iî]nes?|chaine|tv|canal|canaux|direct|live)\b/)
    && (has(/\b(liste|quelles|quels|combien|affiche|montre|voir|regarder|dispo|disponibles?|trouve|cherche|existe|toutes?|tous?)\b/) || countryHits.length > 0 || raw.length <= 40);
  if (asksChannels
      || (has(/\b(disponible|disponibles|existe|diffuse|regarder|trouver|chercher)\b/) && /\.|\?/.test(raw) && raw.length <= 80)) {
    const all = (await store.listChannels({ includeInactive: false })).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base', numeric: true }));
    if (/\bcombien\b/.test(t)) return { ok: true, output: `Il y a actuellement ${all.length} chaînes en direct au catalogue OMNIX (onglet TV). Dis-moi un nom ou une catégorie et je regarde si elle est disponible.` };
    // « toutes les chaînes africaines », « chaînes du Cameroun », « chaînes ivoiriennes »…
    if (countryHits.length) {
      const hits = all.filter((c) => {
        if (countryHits.some((k) => norm(c.name).includes(norm(k)))) return true;
        for (const k of countryHits) {
          const re = COUNTRY_CLUES[k]; if (!re) continue;
          if (re.name && re.name.test(c.name)) return true;
          if (re.host && re.host.test(String(c.playUrl || '')) && !/\((?!${k})[^)]+\)/.test(c.name)) return true;
        }
        return c.group === 'Afrique' && countryHits.includes('Afrique');
      });
      if (hits.length) {
        const names = hits.slice(0, 24).map((c) => c.name).join(', ');
        return { ok: true, output: `Oui — ${hits.length} chaîne(s) ${countryHits.includes('Afrique') ? 'africaine(s)' : 'de ' + countryHits[0]} au catalogue : ${names}${hits.length > 24 ? '…' : ''}. Ouvre l’onglet TV et filtre par catégorie « Afrique » pour les regarder.` };
      }
    }
    const stop = new Set(['chaines', 'chaine', 'tv', 'canal', 'canaux', 'direct', 'live', 'liste', 'quelles', 'quels', 'combien', 'affiche', 'montre', 'voir', 'regarder', 'dispo', 'disponibles', 'disponible', 'trouve', 'trouver', 'cherche', 'chercher', 'existe', 'est', 'sont', 'ce', 'que', 'qu', 'qui', 'tu', 'as', 'y', 'a', 'il', 'les', 'des', 'de', 'du', 'la', 'le', 'en', 'sur', 'omnix', 'quelle', 'dans', 'au', 'aux', 'peut', 'on', 'pour', 'avec', 'moi', 'stp', 'svp', 'diffuse', 'diffusee', 'diffusee', 'maintenant', 'aujourd', 'hui', 'h24', 'faut', 'comment', 'je', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'une', 'un', 'et', 'ou', 'donc', 'mais', 'car', 'ne', 'pas', 'plus', 'bien', 'tres', 'aussi', 'ici', 'la', 'tout', 'tous', 'toute', 'toutes']);
    const kw = t.split(/[^a-z0-9+]+/).filter((w) => w && !stop.has(w) && w.length > 1);
    const key = norm(kw.join(' '));
    if (key) {
      const hits = all.filter((c) => norm(c.name).includes(key) || norm(c.group).includes(key));
      if (hits.length) return { ok: true, output: `Oui — ${hits.length} chaîne(s) trouvée(s) : ${hits.slice(0, 12).map((c) => c.name).join(', ')}${hits.length > 12 ? '…' : ''}. Ouvre l’onglet TV pour les regarder.` };
      return { ok: true, output: `Je ne trouve pas « ${kw.join(' ')} » dans les ${all.length} chaînes du catalogue. Tu peux en faire la demande dans TV ▸ « Demander une chaîne » (nom + URL licenciée si tu l’as), ou importer ta propre playlist dans TV ▸ « Ma playlist ».` };
    }
    const groups = {};
    for (const c of all) { const g = c.group || 'Autres'; groups[g] = (groups[g] || 0) + 1; }
    return { ok: true, output: `${all.length} chaînes en direct disponibles. Catégories : ${Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g} (${n})`).join(' · ')}. Exemples : ${all.slice(0, 10).map((c) => c.name).join(', ')}…` };
  }
  // Question courte « est-ce que X est disponible ? » / « X existe ? »
  if (has(/\b(disponible|disponibles|existe|diffuse|avoir|trouve|cherche)\b/) && raw.length <= 80) {
    const all = await store.listChannels({ includeInactive: false });
    const stopQ = new Set(['est', 'ce', 'que', 'qu', 'qui', 'tu', 'as', 'y', 'a', 'il', 'les', 'des', 'de', 'du', 'la', 'le', 'en', 'sur', 'omnix', 'disponible', 'disponibles', 'existe', 'diffuse', 'diffusee', 'diffusee', 'diffuses', 'trouve', 'chercher', 'cherche', 'avoir', 'peut', 'on', 'pour', 'avec', 'moi', 'je', 'veux', 'voir', 'regarder', 'une', 'un', 'et', 'ou', 'ne', 'pas', 'ici', 'stp', 'svp']);
    const kw = t.split(/[^a-z0-9+]+/).filter((w) => w && !stopQ.has(w) && w.length > 1);
    const key = norm(kw.join(' '));
    if (key) {
      const hits = all.filter((c) => norm(c.name).includes(key) || norm(c.group).includes(key));
      if (hits.length) return { ok: true, output: `Oui — ${hits.length} chaîne(s) : ${hits.slice(0, 12).map((c) => c.name).join(', ')}. Ouvre l’onglet TV pour les regarder.` };
      return { ok: true, output: `« ${kw.join(' ')} » ne figure pas dans les ${all.length} chaînes du catalogue. Tu peux le demander dans TV ▸ « Demander une chaîne », ou importer ta playlist dans TV ▸ « Ma playlist ».` };
    }
  }
  // VOD
  if (has(/\b(vod|films?|film|series?|série|anime|documentaires?|regarder un film|classiques?)\b/)) {
    const items = await store.listVod({ includeInactive: false });
    const stop = new Set(['vod', 'films', 'film', 'series', 'serie', 'anime', 'documentaires', 'documentaire', 'classiques', 'classique', 'regarder', 'un', 'une', 'les', 'des', 'de', 'du', 'la', 'le', 'en', 'sur', 'omnix', 'liste', 'quels', 'quelles', 'combien', 'a', 'y', 'tu', 'dispo', 'disponibles', 'cherche', 'trouve']);
    const kw = t.split(/[^a-z0-9+]+/).filter((w) => w && !stop.has(w) && w.length > 1);
    const key = norm(kw.join(' '));
    if (key) {
      const hits = items.filter((v) => norm(v.title).includes(key) || norm(v.category).includes(key));
      if (hits.length) return { ok: true, output: `${hits.length} résultat(s) VOD : ${hits.slice(0, 12).map((v) => `${v.title} [${v.category}]`).join(' · ')}.` };
    }
    const byCat = {};
    for (const v of items) byCat[v.category] = (byCat[v.category] || 0) + 1;
    return { ok: true, output: `La VOD OMNIX compte ${items.length} œuvres (domaine public / licences libres) : ${Object.entries(byCat).map(([c, n]) => `${c} ${n}`).join(' · ')}. La catégorie « Classiques 18+ » demande une confirmation d’âge.` };
  }
  // Musique
  if (has(/\b(musique|musiques|albums?|audio)\b/)) {
    let items = []; try { items = await store.listMusic({ includeInactive: false }); } catch {}
    if (items.length) return { ok: true, output: `La musique OMNIX propose ${items.length} albums (classique, concerts, livres audio — archive.org) : ${items.slice(0, 8).map((m) => m.title).join(', ')}… Ouvre l’onglet Musique pour écouter.` };
    return { ok: true, output: 'L’onglet Musique rassemble des albums libres (classique, concerts, livres audio).' };
  }
  // Statistiques / état public
  if (has(/\b(statut|status|etat|combien de comptes|combien d[' ]?utilisateurs|nombre d[' ]?utilisateurs|statistiques?)\b/)) {
    const st = await store.stats().catch(() => ({}));
    const chs = await store.listChannels({ includeInactive: false }).catch(() => []);
    return { ok: true, output: `OMNIX aujourd’hui : ${st.users ?? '—'} comptes, ${st.conversations ?? '—'} conversations, ${st.messages ?? '—'} messages, ${chs.length} chaînes en direct.` };
  }
  // Aide / navigation
  if (has(/\b(aide|help|comment|ou\s|où|quelle page|navigation|faire)\b/)) {
    return { ok: true, output: 'Voici ce que tu peux faire sur OMNIX : TV en direct (TV · « Chaînes OMNIX », « Mes chaînes », « Ma playlist »), VOD (VOD), musique (Musique), actualités (Actualités), marketplace, communautés, stockage (Stockage), messages et appels (Messages), publications et reels (Accueil · Reels · Créer). Dis-moi précisément ce que tu cherches : un film, une chaîne, une catégorie…' };
  }
  return null;
}
