export interface Publication {
  slug: string;
  title: string;
  category: string;
  date: string;
  image: string;
  alt: string;
  caption?: string;
}

export interface Collection {
  id: string;
  code: string;
  title: string;
  description: string;
  image: string;
}

/**
 * Liste des publications éditoriales.
 * Laissez vide jusqu'à l'ajout de vos propres photographies et textes.
 */
export const publications: Publication[] = [];

/**
 * Liste des collections éditoriales.
 * Laissez vide jusqu'à l'ajout de vos propres collections.
 */
export const collections: Collection[] = [];
