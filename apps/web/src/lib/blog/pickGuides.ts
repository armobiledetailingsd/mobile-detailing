// Chooses which blog posts to feature as internal links on a page. Posts with
// no inbound links get treated as unimportant by Google, so the picks are
// spread out: a blog post links to the posts after it (wrapping around, so
// every post is linked from others), and city pages rotate by a seed so
// different cities feature different posts. Deterministic, so a page renders
// the same links on every request.

type WithSlug = { slug: string | null };

type PickOptions = {
  count: number;
  /** Slug of the current post, which is left out; picks start after it. */
  exclude?: string | null;
  /** Rotates the starting post, e.g. by page slug. */
  seed?: string;
};

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

export function pickGuides<T extends WithSlug>(
  posts: T[],
  { count, exclude, seed }: PickOptions,
): T[] {
  const withSlug = posts.filter((p) => p.slug);
  if (withSlug.length === 0) return [];

  const currentIndex = exclude ? withSlug.findIndex((p) => p.slug === exclude) : -1;
  const start = currentIndex >= 0 ? currentIndex + 1 : seed ? hash(seed) % withSlug.length : 0;

  const picks: T[] = [];
  for (let i = 0; i < withSlug.length && picks.length < count; i++) {
    const post = withSlug[(start + i) % withSlug.length];
    if (post && post.slug !== exclude) picks.push(post);
  }
  return picks;
}
