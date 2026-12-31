import { api, ApiError } from './api';

export type ProfileImageKind = 'avatar' | 'cover';

const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;
const HEIC_TYPE = /hei[cf]/i;

/** Accepte les images même quand le navigateur ne fournit pas le type MIME (galeries, gestionnaires de fichiers). */
export function isImageCandidate(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return !file.type && IMAGE_EXT.test(file.name || '');
}

function isHeic(file: File): boolean {
  return HEIC_TYPE.test(file.type) || /\.hei[cf]$/i.test(file.name || '');
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Impossible de préparer cette image.')), 'image/jpeg', quality);
  });
}

/** Convertit un HEIC/HEIF (photos iPhone) en JPEG. Chargé à la demande pour ne pas alourdir la page. */
async function convertHeic(file: File): Promise<File> {
  try {
    const mod: any = await import('heic2any');
    const convert = mod.default ?? mod;
    const out = await convert({ blob: file, toType: 'image/jpeg', quality: 0.9 });
    const blob: Blob = Array.isArray(out) ? out[0] : out;
    return new File([blob], (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    throw new Error('Cette photo HEIC ne peut pas être convertie. Exporte-la en JPG depuis ton téléphone, puis réessaie.');
  }
}

async function decodeImage(file: File): Promise<{ image: CanvasImageSource; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch { /* repli ci-dessous */ }
  }
  if (isHeic(file)) return decodeImage(await convertHeic(file));
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Format photo non pris en charge. Essaie un fichier JPG, PNG ou WebP.'));
      img.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** Normalise les photos de profil avant l'envoi: taille bornée, orientation appliquée, JPEG standard. */
export async function prepareProfileImage(file: File, kind: ProfileImageKind): Promise<File> {
  if (!isImageCandidate(file)) throw new Error('Choisis un fichier image (JPG, PNG, WebP ou HEIC).');
  if (!file.size) throw new Error('Le fichier image est vide.');
  const decoded = await decodeImage(file);
  try {
    if (!decoded.width || !decoded.height) throw new Error('Dimensions de l’image invalides.');
    const maxEdge = kind === 'avatar' ? 900 : 1920;
    const scale = Math.min(1, maxEdge / Math.max(decoded.width, decoded.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Le navigateur ne peut pas traiter cette image.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(decoded.image, 0, 0, canvas.width, canvas.height);

    let quality = 0.88;
    let blob = await canvasBlob(canvas, quality);
    while (blob.size > MAX_UPLOAD_BYTES && quality > 0.52) {
      quality -= 0.1;
      blob = await canvasBlob(canvas, quality);
    }
    while (blob.size > MAX_UPLOAD_BYTES && Math.max(canvas.width, canvas.height) > 720) {
      canvas.width = Math.max(1, Math.round(canvas.width * 0.82));
      canvas.height = Math.max(1, Math.round(canvas.height * 0.82));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(decoded.image, 0, 0, canvas.width, canvas.height);
      blob = await canvasBlob(canvas, 0.62);
    }
    if (blob.size > MAX_UPLOAD_BYTES) throw new Error('Cette image reste trop volumineuse après optimisation. Choisis une image plus petite.');
    const base = (file.name || '').replace(/\.[^.]+$/, '') || kind;
    return new File([blob], `${base}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } finally {
    decoded.release();
  }
}

/** Message lisible pour l'utilisateur, selon le code renvoyé par le serveur. */
export function explainUploadError(e: unknown): string {
  const status = e instanceof ApiError ? e.status : (e as any)?.status;
  const message = (e as any)?.message || '';
  if (status === 401 || status === 403) return 'Ta session a expiré. Reconnecte-toi puis réessaie.';
  if (status === 413) return 'Photo trop lourde pour le serveur. Choisis une image plus petite.';
  if (status === 415) return 'Format refusé par le serveur. Exporte la photo en JPG puis réessaie.';
  if (status === 404) return 'Le service de photos est indisponible pour le moment (404). Réessaie plus tard.';
  if (status === 0) return 'Connexion instable : la photo n’a pas pu être envoyée. Réessaie.';
  if (status && status >= 500) return `Le serveur de photos ne répond pas correctement (erreur ${status}). Réessaie dans un instant.`;
  if (status) return `${message || 'La photo n’a pas été acceptée.'} (erreur ${status})`;
  return message || 'La photo n’a pas pu être importée. Réessaie.';
}

/**
 * Prépare puis envoie la photo. Les erreurs de préparation (format, HEIC) et
 * d'envoi (serveur) sont distinguées pour que l'utilisateur sache quoi faire.
 */
export async function uploadProfileImage(kind: ProfileImageKind, file: File, path: string): Promise<void> {
  let upload: File;
  try {
    upload = await prepareProfileImage(file, kind);
  } catch (e) {
    throw new Error((e as any)?.message || 'Cette photo ne peut pas être utilisée.');
  }
  const form = new FormData();
  form.append('file', upload, upload.name);
  try {
    await api(path, { body: form });
  } catch (e) {
    throw new Error(explainUploadError(e));
  }
}
