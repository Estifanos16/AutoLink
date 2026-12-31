'use client';

// Cross-component invalidation for knowledge category lists. Category
// management lives on its own tab, while category dropdowns are fetched by
// the systems bulk form and the guide form. Panels remount on tab/route
// changes, but dispatching this event also refreshes any already-mounted
// consumer immediately after a category is created, edited, or removed.

export const CATEGORIES_CHANGED_EVENT = 'autolink:categories-changed';

export function notifyCategoriesChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CATEGORIES_CHANGED_EVENT));
  }
}

export function onCategoriesChanged(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(CATEGORIES_CHANGED_EVENT, listener);
  return () => window.removeEventListener(CATEGORIES_CHANGED_EVENT, listener);
}
