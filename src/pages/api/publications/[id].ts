import type { APIRoute } from 'astro';
import { isAdminAuthenticated, verifySessionToken, SESSION_COOKIE_NAME } from '../../../lib/auth';
import {
  updatePublication,
  deletePublication,
  setHeroPublicationId,
  getPublicationById,
  type ModerationStatus,
} from '../../../lib/storage';

const VALID_MODERATION_STATUSES: ModerationStatus[] = ['pending', 'approved', 'rejected'];

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  if (!isAdminAuthenticated(cookies)) {
    return new Response(JSON.stringify({ error: 'Non autorisé.' }), { status: 401 });
  }

  const id = params.id;
  if (!id) return new Response(JSON.stringify({ error: 'ID manquant.' }), { status: 400 });

  const existing = getPublicationById(id);
  if (!existing) {
    return new Response(JSON.stringify({ error: 'Publication introuvable.' }), { status: 404 });
  }

  const body = await request.json();
  const token = cookies.get(SESSION_COOKIE_NAME)?.value;
  const adminUsername = token ? verifySessionToken(token) ?? 'admin' : 'admin';

  let moderationStatus: ModerationStatus | undefined;
  if (body.moderationStatus !== undefined) {
    const requested = String(body.moderationStatus) as ModerationStatus;
    if (!VALID_MODERATION_STATUSES.includes(requested)) {
      return new Response(JSON.stringify({ error: 'Statut de modération invalide.' }), { status: 400 });
    }
    moderationStatus = requested;
  }

  const effectiveStatus = moderationStatus ?? existing.moderationStatus ?? 'pending';
  if (body.published === true && effectiveStatus !== 'approved') {
    return new Response(
      JSON.stringify({ error: 'Impossible de publier : la publication doit d’abord être approuvée par modération.' }),
      { status: 400 }
    );
  }

  if (body.setAsHero === true && effectiveStatus === 'approved') {
    setHeroPublicationId(id);
  }

  const updated = updatePublication(id, {
    ...(body.title !== undefined && { title: String(body.title).trim() }),
    ...(body.description !== undefined && { description: String(body.description).trim() }),
    ...(body.category !== undefined && { category: String(body.category).trim() }),
    ...(body.collectionId !== undefined && { collectionId: body.collectionId || undefined }),
    ...(body.published !== undefined && { published: Boolean(body.published) }),
    ...(moderationStatus !== undefined && {
      moderationStatus,
      moderatedAt: new Date().toISOString(),
      moderatedBy: adminUsername,
    }),
    ...(body.moderationNote !== undefined && { moderationNote: String(body.moderationNote).trim() }),
  });

  if (!updated) {
    return new Response(JSON.stringify({ error: 'Publication introuvable.' }), { status: 404 });
  }

  return new Response(JSON.stringify({ ok: true, publication: updated }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const DELETE: APIRoute = async ({ params, cookies }) => {
  if (!isAdminAuthenticated(cookies)) {
    return new Response(JSON.stringify({ error: 'Non autorisé.' }), { status: 401 });
  }

  const id = params.id;
  if (!id) return new Response(JSON.stringify({ error: 'ID manquant.' }), { status: 400 });

  const deleted = deletePublication(id);
  if (!deleted) {
    return new Response(JSON.stringify({ error: 'Publication introuvable.' }), { status: 404 });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
