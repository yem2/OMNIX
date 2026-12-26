export type ProfileImageKind = 'avatar' | 'cover';

const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Impossible de préparer cette image.')), 'image/jpeg', quality);
  });
}

async function decodeImage(file: File): Promise<{ image: CanvasImageSource; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch { /* fallback Image below */ }
  }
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
  if (!file.type.startsWith('image/')) throw new Error('Choisis un fichier image.');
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
    const base = file.name.replace(/\.[^.]+$/, '') || kind;
    return new File([blob], `${base}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } finally {
    decoded.release();
  }
}
