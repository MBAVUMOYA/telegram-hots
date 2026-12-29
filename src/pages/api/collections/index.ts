import type { APIRoute } from 'astro';
import { isAdminAuthenticated } from '../../../lib/auth';
import { createCollection, deleteCollection } from '../../../lib/storage';

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isAdminAuthenticated(cookies)) {
    return new Response(JSON.stringify({ error: 'Non autorisé.' }), { status: 401 });
  }

  const body = await request.json();
  const code = String(body.code || 'VOL.').trim();
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();

  if (!title) {
    return new Response(JSON.stringify({ error: 'Titre de collection requis.' }), { status: 400 });
  }

  const col = createCollection({ code, title, description });
  return new Response(JSON.stringify({ ok: true, collection: col }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const DELETE: APIRoute = async ({ request, cookies }) => {
  if (!isAdminAuthenticated(cookies)) {
    return new Response(JSON.stringify({ error: 'Non autorisé.' }), { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id || '');
  if (!id || !deleteCollection(id)) {
    return new Response(JSON.stringify({ error: 'Collection introuvable.' }), { status: 404 });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
