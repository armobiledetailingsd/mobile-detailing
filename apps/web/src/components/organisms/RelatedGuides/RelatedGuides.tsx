import Link from 'next/link';
import type { AllBlogPostsQueryResult } from '@/sanity.types';
import { BlogPostCard } from '@/components/molecules/BlogPostCard';
import { createDocDataAttribute } from '@/lib/sanity/dataAttribute';
import { urlForImage } from '@/lib/sanity/image';

type RelatedGuidesProps = {
  posts: AllBlogPostsQueryResult;
  heading?: string;
  eyebrow?: string;
};

// Links to blog posts from the homepage, city pages and other posts, so
// Google sees the posts as part of the site instead of orphans only reachable
// from /blog.
export function RelatedGuides({
  posts,
  heading = 'Helpful car care guides',
  eyebrow = 'From the blog',
}: RelatedGuidesProps) {
  if (posts.length === 0) return null;

  return (
    <section aria-labelledby="related-guides-heading" className="bg-paper border-t border-line">
      <div className="max-w-[1100px] mx-auto py-20 px-6">
        <p className="m-0 mb-[10px] text-xs font-semibold tracking-[0.12em] uppercase text-muted">
          {eyebrow}
        </p>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <h2
            id="related-guides-heading"
            className="m-0 font-sans font-semibold text-[clamp(26px,4vw,38px)] tracking-[-0.02em] text-ink1"
          >
            {heading}
          </h2>
          <Link href="/blog" className="text-[15px] font-semibold text-ink1">
            All guides →
          </Link>
        </div>
        <div className="grid gap-6 grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))]">
          {posts.map((post) => (
            <div key={post._id} data-sanity={createDocDataAttribute(post).toString()}>
              <BlogPostCard
                headingLevel="h3"
                title={post.title ?? 'Untitled post'}
                slug={post.slug ?? ''}
                excerpt={post.excerpt ?? ''}
                coverImageUrl={
                  post.coverImage
                    ? urlForImage(post.coverImage).width(800).height(450).url()
                    : undefined
                }
                coverImageAlt={post.coverImage?.alt ?? undefined}
                publishedAt={post.publishedAt ?? undefined}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
