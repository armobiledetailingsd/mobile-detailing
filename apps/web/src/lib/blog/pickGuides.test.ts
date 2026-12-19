import { describe, expect, it } from 'vitest';
import { pickGuides } from './pickGuides';

const posts = ['a', 'b', 'c', 'd', 'e', 'f'].map((slug) => ({ slug }));
const slugs = (list: { slug: string | null }[]) => list.map((p) => p.slug);

describe('pickGuides', () => {
  it('returns the first posts when there is no seed', () => {
    expect(slugs(pickGuides(posts, { count: 3 }))).toEqual(['a', 'b', 'c']);
  });

  it('excludes the current post and takes the posts after it, wrapping around', () => {
    expect(slugs(pickGuides(posts, { count: 3, exclude: 'e' }))).toEqual(['f', 'a', 'b']);
    expect(slugs(pickGuides(posts, { count: 3, exclude: 'a' }))).toEqual(['b', 'c', 'd']);
  });

  it('links every post from at least one other post', () => {
    const linked = new Set(
      posts.flatMap((p) => slugs(pickGuides(posts, { count: 3, exclude: p.slug }))),
    );
    expect([...linked].sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('rotates the starting post by seed so different pages feature different posts', () => {
    const picks = [
      'mobile-detailing-carlsbad',
      'mobile-detailing-vista',
      'mobile-detailing-del-mar',
    ].map((seed) => slugs(pickGuides(posts, { count: 3, seed })).join(','));
    expect(new Set(picks).size).toBeGreaterThan(1);
    // Same seed is stable across renders.
    expect(slugs(pickGuides(posts, { count: 3, seed: 'x' }))).toEqual(
      slugs(pickGuides(posts, { count: 3, seed: 'x' })),
    );
  });

  it('never returns more posts than exist, and skips posts without a slug', () => {
    const few = [{ slug: 'a' }, { slug: null }, { slug: 'b' }];
    expect(slugs(pickGuides(few, { count: 3 }))).toEqual(['a', 'b']);
    expect(pickGuides(few, { count: 3, exclude: 'a' }).map((p) => p.slug)).toEqual(['b']);
    expect(pickGuides([], { count: 3 })).toEqual([]);
  });
});
