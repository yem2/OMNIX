// OMNIX — lecture minimale d'un corps multipart/form-data (sans dépendance).
// Renvoie les champs texte, le premier fichier (`file`) et tous les fichiers (`files`, avec leur champ).
export function parseMultipart(buf, contentType) {
  const m = contentType?.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!m) return { fields: {}, file: null, files: [] };
  const b = '--' + (m[1] || m[2]).trim();
  const bbuf = Buffer.from(b);
  const parts = [];
  let start = buf.indexOf(bbuf);
  if (start < 0) return { fields: {}, file: null, files: [] };
  start += bbuf.length;
  while (true) {
    const end = buf.indexOf(bbuf, start);
    if (end < 0) break;
    let p = buf.slice(start, end);
    if (p[0] === 0x0d && p[1] === 0x0a) p = p.slice(2);
    if (p[p.length - 2] === 0x0d && p[p.length - 1] === 0x0a) p = p.slice(0, p.length - 2);
    if (p.length) parts.push(p);
    start = end + bbuf.length;
  }
  let file = null; const fields = {}; const files = [];
  for (const part of parts) {
    const he = part.indexOf('\r\n\r\n'); if (he < 0) continue;
    const header = part.slice(0, he).toString('utf8');
    const body = part.slice(he + 4);
    const nameM = header.match(/name="([^"]+)"/i);
    const fileM = header.match(/filename="([^"]*)"/i);
    const ctM = header.match(/Content-Type:\s*([^\r\n]+)/i);
    if (!nameM) continue;
    if (fileM && fileM[1]) {
      const f = { field: nameM[1], name: fileM[1], mime: ctM ? ctM[1].trim() : 'application/octet-stream', buffer: body };
      files.push(f);
      if (!file) file = f;
    }
    else fields[nameM[1]] = body.toString('utf8');
  }
  return { fields, file, files };
}
