import type { APIRoute } from 'astro';
import { isAdminAuthenticated } from '../../lib/auth';
import { setHeroFraming, getHeroFraming } from '../../lib/storage';

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isAdminAuthenticated(cookies)) {
    return new Response(JSON.stringify({ error: 'Non autorisé.' }), { status: 401 });
  }

  try {
    const body = await request.json();
    setHeroFraming({
      posX: Number(body.posX ?? 50),
      posY: Number(body.posY ?? 50),
      zoom: Number(body.zoom ?? 1),
    });
    return new Response(JSON.stringify({ ok: true, framing: getHeroFraming() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Données invalides.' }), { status: 400 });
  }
};
