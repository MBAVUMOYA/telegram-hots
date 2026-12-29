import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export type ModerationStatus = 'pending' | 'approved' | 'rejected';

export interface Publication {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  collectionId?: string;
  filename: string;
  mimeType: string;
  telegramUrl?: string;
  whatsappUrl?: string;
  published: boolean;
  moderationStatus?: ModerationStatus;
  moderatedAt?: string;
  moderatedBy?: string;
  moderationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Collection {
  id: string;
  code: string;
  title: string;
  description: string;
  createdAt: string;
}

export interface HeroFraming {
  posX: number;
  posY: number;
  zoom: number;
}

interface DatabaseSchema {
  publications: Publication[];
  collections: Collection[];
  heroPublicationId: string | null;
  heroFraming?: HeroFraming;
}

const PRIVATE_DIR = path.resolve(process.cwd(), 'storage', 'private');
const UPLOADS_DIR = path.join(PRIVATE_DIR, 'uploads');
const DB_PATH = path.join(PRIVATE_DIR, 'db.json');

function ensureStorage(): void {
  if (!fs.existsSync(PRIVATE_DIR)) fs.mkdirSync(PRIVATE_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const initial: DatabaseSchema = {
      publications: [],
      collections: [],
      heroPublicationId: null,
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
  }
}

function readDb(): DatabaseSchema {
  ensureStorage();
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw) as DatabaseSchema;
}

function writeDb(data: DatabaseSchema): void {
  ensureStorage();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '') || crypto.randomUUID().slice(0, 8);
}

export function getAllPublications(): Publication[] {
  return readDb().publications;
}

export function isPublicationPublic(pub: Publication): boolean {
  return Boolean(pub.published && pub.moderationStatus === 'approved');
}

export function getPublishedPublications(): Publication[] {
  return readDb().publications.filter((p) => isPublicationPublic(p));
}

export function getPublicationById(id: string): Publication | undefined {
  return readDb().publications.find((p) => p.id === id);
}

export function getPublicationBySlug(slug: string): Publication | undefined {
  return readDb().publications.find((p) => p.slug === slug);
}

export function getHeroPublication(): Publication | undefined {
  const db = readDb();
  if (!db.heroPublicationId) return undefined;
  return db.publications.find((p) => p.id === db.heroPublicationId && isPublicationPublic(p));
}

export function getHeroPublicationId(): string | null {
  return readDb().heroPublicationId;
}

export function setHeroPublicationId(id: string | null): void {
  const db = readDb();
  db.heroPublicationId = id;
  writeDb(db);
}

export function getHeroFraming(): HeroFraming {
  const db = readDb();
  return db.heroFraming ?? { posX: 50, posY: 50, zoom: 1 };
}

export function setHeroFraming(framing: HeroFraming): void {
  const db = readDb();
  db.heroFraming = {
    posX: Math.min(100, Math.max(0, Number(framing.posX) || 50)),
    posY: Math.min(100, Math.max(0, Number(framing.posY) || 50)),
    zoom: Math.min(2.5, Math.max(1, Number(framing.zoom) || 1)),
  };
  writeDb(db);
}

export function saveUploadedFile(buffer: Buffer, originalName: string): string {
  ensureStorage();
  const ext = path.extname(originalName).toLowerCase() || '.jpg';
  const safeName = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, safeName), buffer);
  return safeName;
}

export function getUploadedFilePath(filename: string): string | null {
  const safeBase = path.basename(filename);
  const fullPath = path.join(UPLOADS_DIR, safeBase);
  if (!fs.existsSync(fullPath)) return null;
  return fullPath;
}

export function createPublication(input: Omit<Publication, 'id' | 'slug' | 'createdAt' | 'updatedAt'>): Publication {
  const db = readDb();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const baseSlug = slugify(input.title);
  const slug = db.publications.some((p) => p.slug === baseSlug)
    ? `${baseSlug}-${id.slice(0, 4)}`
    : baseSlug;

  const pub: Publication = {
    ...input,
    id,
    slug,
    published: false,
    moderationStatus: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  db.publications.unshift(pub);
  writeDb(db);
  return pub;
}

export function updatePublication(
  id: string,
  updates: Partial<
    Pick<
      Publication,
      | 'title'
      | 'description'
      | 'category'
      | 'collectionId'
      | 'telegramUrl'
      | 'whatsappUrl'
      | 'published'
      | 'moderationStatus'
      | 'moderatedAt'
      | 'moderatedBy'
      | 'moderationNote'
    >
  >
): Publication | null {
  const db = readDb();
  const index = db.publications.findIndex((p) => p.id === id);
  if (index === -1) return null;

  const current = db.publications[index];
  const nextStatus = updates.moderationStatus ?? current.moderationStatus ?? 'pending';
  const requestedPublished = updates.published !== undefined ? updates.published : current.published;

  // Empêche strictement toute publication tant que la modération n'est pas approuvée
  const safePublished = nextStatus === 'approved' ? requestedPublished : false;

  db.publications[index] = {
    ...current,
    ...updates,
    moderationStatus: nextStatus,
    published: safePublished,
    updatedAt: new Date().toISOString(),
  };
  writeDb(db);
  return db.publications[index];
}

export function deletePublication(id: string): boolean {
  const db = readDb();
  const pub = db.publications.find((p) => p.id === id);
  if (!pub) return false;

  const filePath = getUploadedFilePath(pub.filename);
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  db.publications = db.publications.filter((p) => p.id !== id);
  if (db.heroPublicationId === id) {
    db.heroPublicationId = null;
  }
  writeDb(db);
  return true;
}

export function getAllCollections(): Collection[] {
  return readDb().collections;
}

export function createCollection(input: Omit<Collection, 'id' | 'createdAt'>): Collection {
  const db = readDb();
  const col: Collection = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  db.collections.push(col);
  writeDb(db);
  return col;
}

export function deleteCollection(id: string): boolean {
  const db = readDb();
  const before = db.collections.length;
  db.collections = db.collections.filter((c) => c.id !== id);
  if (db.collections.length === before) return false;
  db.publications = db.publications.map((p) =>
    p.collectionId === id ? { ...p, collectionId: undefined } : p
  );
  writeDb(db);
  return true;
}
