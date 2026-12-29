import type { APIRoute } from 'astro';
import { isAdminAuthenticated } from '../../../lib/auth';
import {
  createPublication,
  saveUploadedFile,
  setHeroPublicationId,
} from '../../../lib/storage';

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isAdminAuthenticated(cookies)) {
    return new Response(JSON.stringify({ error: 'Non autorisé.' }), { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('photo');
    const title = String(formData.get('title') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const category = String(formData.get('category') || 'Série Studio').trim();
    const collectionId = String(formData.get('collectionId') || '').trim() || undefined;
    const setAsHero = formData.get('setAsHero') === 'true';

    if (!(file instanceof File) || file.size === 0) {
      return new Response(JSON.stringify({ error: 'Photographie requise.' }), { status: 400 });
    }
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    if (file.size > MAX_FILE_SIZE) {
      return new Response(JSON.stringify({ error: 'Fichier trop volumineux (max 10 Mo).' }), { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return new Response(JSON.stringify({ error: 'Format non autorisé (JPEG, PNG, WebP, AVIF uniquement).' }), { status: 400 });
    }
    if (!title) {
      return new Response(JSON.stringify({ error: 'Titre requis.' }), { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const filename = saveUploadedFile(buffer, file.name);

    // Toute nouvelle publication démarre obligatoirement en attente de modération
    const pub = createPublication({
      title,
      description,
      category,
      collectionId,
      filename,
      mimeType: file.type || 'image/jpeg',
      published: false,
      moderationStatus: 'pending',
    });

    if (setAsHero) {
      setHeroPublicationId(pub.id);
    }

    return new Response(JSON.stringify({ ok: true, publication: pub }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Erreur lors de l’enregistrement.' }), { status: 500 });
  }
};
