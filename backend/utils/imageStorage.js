const supabase = require('../db');

const BUCKET_NAME = 'citaspro-uploads';
const MAX_BASE64_CHARS = 8 * 1024 * 1024;

/**
 * Sube una imagen en base64 (preferiblemente WebP) a Supabase Storage y devuelve su URL pública corta.
 * @param {string} rawInput Base64 o Data URL de la imagen.
 * @returns {Promise<{ url: string }>}
 */
async function uploadBase64ToStorage(rawInput) {
  let raw = String(rawInput || '').trim();
  if (!raw) {
    const err = new Error('Falta imagen en base64');
    err.statusCode = 400;
    throw err;
  }

  let mimeType = 'image/webp';
  let ext = 'webp';
  if (raw.startsWith('data:')) {
    const match = raw.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
    if (match) {
      mimeType = match[1].toLowerCase();
      if (mimeType.includes('webp')) ext = 'webp';
      else if (mimeType.includes('png')) ext = 'png';
      else if (mimeType.includes('gif')) ext = 'gif';
      else ext = 'jpg';
    }
    const commaIdx = raw.indexOf(',');
    if (commaIdx > 0) raw = raw.slice(commaIdx + 1);
  }

  if (raw.length > MAX_BASE64_CHARS) {
    const err = new Error('La imagen supera el límite permitido (5MB)');
    err.statusCode = 413;
    throw err;
  }

  const buffer = Buffer.from(raw, 'base64');
  // Nombre compacto para mantener URLs cortas en base de datos
  const fileName = `i/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`;

  let { data: storageData, error: storageErr } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(fileName, buffer, {
      contentType: mimeType,
      upsert: true
    });

  if (storageErr && /not found|bucket/i.test(storageErr.message || '')) {
    await supabase.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: 10485760,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    }).catch(() => {});
    const retry = await supabase.storage
      .from(BUCKET_NAME)
      .upload(fileName, buffer, { contentType: mimeType, upsert: true });
    storageData = retry.data;
    storageErr = retry.error;
  }

  if (!storageErr && storageData) {
    const { data: pubData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(fileName);
    if (pubData && pubData.publicUrl) {
      return { url: pubData.publicUrl };
    }
  }

  // Fallback opcional a ImgBB solo si Supabase Storage falla y existe clave válida
  const apiKey = process.env.IMGBB_API_KEY;
  if (apiKey) {
    const params = new URLSearchParams();
    params.append('image', raw);
    const imgRes = await fetch('https://api.imgbb.com/1/upload?key=' + encodeURIComponent(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });
    const imgData = await imgRes.json().catch(() => null);
    if (imgRes.ok && imgData && imgData.success && imgData.data && imgData.data.url) {
      return { url: imgData.data.url };
    }
  }

  throw new Error(storageErr ? storageErr.message : 'No se pudo almacenar la imagen');
}

/**
 * Garantiza que un campo de imagen nunca guarde base64 ni URLs blob temporales en Postgres.
 * Si llega data:image/... lo sube a Storage y devuelve la URL corta.
 */
async function ensureShortImageUrl(val) {
  const s = String(val || '').trim();
  if (!s || s.startsWith('blob:')) return '';
  if (s.startsWith('data:image/')) {
    try {
      const { url } = await uploadBase64ToStorage(s);
      return url || '';
    } catch (e) {
      console.error('[IMAGE GUARD] No se pudo convertir data URL a Storage:', e.message);
      return '';
    }
  }
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

/**
 * Soporta tanto URL simple como JSON array de URLs (productos / galería).
 */
async function ensureImageField(val) {
  if (Array.isArray(val)) {
    const out = await Promise.all(val.map(ensureShortImageUrl));
    return out.filter(Boolean);
  }
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.startsWith('[')) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) {
        const out = await Promise.all(parsed.map(ensureShortImageUrl));
        const clean = out.filter(Boolean);
        return clean.length ? JSON.stringify(clean) : '';
      }
    } catch (e) {}
  }
  return ensureShortImageUrl(s);
}

module.exports = {
  BUCKET_NAME,
  uploadBase64ToStorage,
  ensureShortImageUrl,
  ensureImageField
};
