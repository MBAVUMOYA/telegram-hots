import fs from 'node:fs';
import type { APIRoute } from 'astro';
import { isAdminAuthenticated } from '../../../lib/auth';
import { getPublicationById, getUploadedFilePath, isPublicationPublic } from '../../../lib/storage';

export const GET: APIRoute = async ({ params, cookies }) => {
  const id = params.id;
  if (!id) {
    return new Response('Not found', { status: 404 });
  }

  const pub = getPublicationById(id);
  if (!pub) {
    return new Response('Not found', { status: 404 });
  }

  const isAdmin = isAdminAuthenticated(cookies);
  const isPublic = isPublicationPublic(pub);
  if (!isPublic && !isAdmin) {
    return new Response('Forbidden', { status: 403 });
  }

  const filePath = getUploadedFilePath(pub.filename);
  if (!filePath) {
    return new Response('File not found', { status: 404 });
  }

  const buffer = fs.readFileSync(filePath);
  return new Response(buffer, {
    status: 200,
    headers: {
      'Content-Type': pub.mimeType || 'image/jpeg',
      'Cache-Control': isPublic ? 'public, max-age=3600' : 'private, no-store',
    },
  });
};
