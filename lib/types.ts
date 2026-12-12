export interface Recipe {
  id: number;
  book: string;
  author: string;
  name: string;
  page: string;
  category: string;
  ingredients: string[];
  link: string;
  /** The user's personal verdicts (a recipe can carry more than one). */
  triedTags: string[];
  notes: string;
  /** 1-based row number in the source sheet (for write-back). */
  row?: number;
  /** Cuisine from the sheet's Cuisine column (values follow its Tagging rules tab). */
  cuisine?: string;
  /** URLs the user rejected for this recipe; the finder never re-suggests them. */
  rejectedLinks?: string[];
}

/** Structured interpretation of a natural-language query. */
export interface QuerySpec {
  categories: string[];
  ingredients: string[];
  excludeIngredients: string[];
  triedTags: string[];
  books: string[];
  authors: string[];
  keywords: string[];
  cuisines: string[];
  untriedOnly: boolean;
  triedOnly: boolean;
  hasLink: boolean;
}

/** Hard filters coming from explicit UI controls (always AND-applied). */
export interface UiFilters {
  categories?: string[];
  ingredients?: string[];
  triedTags?: string[];
  books?: string[];
  authors?: string[];
  excludeIngredients?: string[];
  cuisines?: string[];
  untriedOnly?: boolean;
  hasLink?: boolean;
}

export interface SearchResult {
  recipe: Recipe;
  reason: string;
}

export interface SearchResponse {
  results: SearchResult[];
  spec: QuerySpec | null;
  aiPowered: boolean;
  totalRecipes: number;
  note?: string;
}

export interface MenuCourse {
  course: string;
  recipe: Recipe;
  reason: string;
}

export interface MenuResponse {
  menu: MenuCourse[];
  aiPowered: boolean;
  totalRecipes: number;
  note?: string;
}

export interface MetaResponse {
  totalRecipes: number;
  books: string[];
  authors: string[];
  cuisines: string[];
  features: {
    ai: boolean;
    cuisine: boolean;
    /** Server can write back to the sheet at all (service account configured). */
    writeback: boolean;
    /** This user may edit verdicts/notes (owner role + writeback enabled). */
    canEdit: boolean;
  };
}
