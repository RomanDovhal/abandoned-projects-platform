export interface Subcategory {
  slug: string;
  name: string;
  keywords: readonly string[];
  github: string;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  subcategories: readonly Subcategory[];
}

export interface Audience {
  slug: string;
  name: string;
  keywords: readonly string[];
}

export const MAX_PROJECT_SUBCATEGORIES = 3;
export const MAX_AUDIENCES = 4;
