import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import {
  PortableText,
  type PortableTextBlock,
  type PortableTextComponents,
} from '@portabletext/react';
import { createDocDataAttribute } from '@/lib/sanity/dataAttribute';
import { formatDate } from '@/lib/formatDate';
import { urlForImage } from '@/lib/sanity/image';
import { BlogBookingCta } from '@/components/organisms/BlogBookingCta';
import { RelatedGuides } from '@/components/organisms/RelatedGuides';
import { pickGuides } from '@/lib/blog/pickGuides';
import { getAllBlogPosts, getAllBlogPostSlugs, getBlogPostBySlug } from '@/lib/sanity/queries/blog';
import { getSiteSettings } from '@/lib/sanity/queries/global';
import { baseUrl } from '@/lib/seo/baseUrl';
import { pageTitle } from '@/lib/seo/pageTitle';
import { serializeJsonLd } from '@/lib/seo/jsonLd';

type RouteParams = { slug: string };

export const dynamicParams = true;
export const revalidate = 86400;

export async function generateStaticParams(): Promise<RouteParams[]> {
  const posts = await getAllBlogPostSlugs();
  return posts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata(props: { params: Promise<RouteParams> }): Promise<Metadata> {
  const { slug } = await props.params;
  const [post, siteSettings] = await Promise.all([getBlogPostBySlug(slug), getSiteSettings()]);
  if (!post) {
    return { title: 'Post not found' };
  }

  const ogImage = post.seo?.openGraphImage ?? post.coverImage;
  const ogImageUrl = ogImage ? urlForImage(ogImage).width(1200).height(630).url() : undefined;

  return {
    title: pageTitle(post.seo?.metaTitle ?? post.title, siteSettings?.siteName),
    description: post.seo?.metaDescription ?? post.excerpt ?? undefined,
    alternates: { canonical: `${baseUrl}/blog/${slug}` },
    robots: post.seo?.noIndex ? { index: false, follow: false } : undefined,
    openGraph: ogImageUrl
      ? {
          type: 'article',
          images: [{ url: ogImageUrl }],
        }
      : undefined,
    twitter: ogImageUrl
      ? {
          card: 'summary_large_image',
          images: [ogImageUrl],
        }
      : undefined,
  };
}

const portableTextComponents: PortableTextComponents = {
  types: {
    image: ({ value }: { value: { alt?: string } }) => (
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          margin: '24px 0',
          borderRadius: 'var(--radius-md)',
          overflow: 'hidden',
        }}
      >
        <Image
          src={urlForImage(value).width(760).url()}
          alt={value.alt || ''}
          fill
          sizes="(max-width: 800px) 100vw, 760px"
          style={{ objectFit: 'cover' }}
        />
      </div>
    ),
  },
  block: {
    h2: ({ children }) => (
      <h2 style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.3, margin: '40px 0 16px' }}>
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3, margin: '32px 0 12px' }}>
        {children}
      </h3>
    ),
    normal: ({ children }) => <p style={{ margin: '0 0 20px' }}>{children}</p>,
    blockquote: ({ children }) => (
      <blockquote
        style={{
          margin: '24px 0',
          padding: '4px 20px',
          borderLeft: '3px solid var(--text-muted, #9aa0a6)',
          fontStyle: 'italic',
        }}
      >
        {children}
      </blockquote>
    ),
  },
  list: {
    bullet: ({ children }) => (
      <ul style={{ margin: '0 0 20px', paddingLeft: 24, listStyleType: 'disc' }}>{children}</ul>
    ),
    number: ({ children }) => (
      <ol style={{ margin: '0 0 20px', paddingLeft: 24, listStyleType: 'decimal' }}>{children}</ol>
    ),
  },
  listItem: {
    bullet: ({ children }) => <li style={{ margin: '0 0 8px' }}>{children}</li>,
    number: ({ children }) => <li style={{ margin: '0 0 8px' }}>{children}</li>,
  },
};

export default async function BlogPostPage(props: { params: Promise<RouteParams> }) {
  const { slug } = await props.params;

  const settings = await getSiteSettings();
  // Disabled only when explicitly false; missing field counts as enabled.
  if (settings?.blogEnabled === false) notFound();

  const [post, allPosts] = await Promise.all([getBlogPostBySlug(slug), getAllBlogPosts()]);
  if (!post) notFound();
  // The posts after this one (wrapping), so every post is linked from others.
  const moreGuides = pickGuides(allPosts, { count: 3, exclude: slug });

  const postUrl = `${baseUrl}/blog/${slug}`;
  const siteName = settings?.organizationLegalName ?? settings?.siteName;
  const publisherLogoUrl = settings?.logo?.asset
    ? urlForImage(settings.logo).width(600).url()
    : undefined;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    image: post.coverImage ? [urlForImage(post.coverImage).width(1200).url()] : undefined,
    datePublished: post.publishedAt,
    dateModified: post._updatedAt ?? post.publishedAt,
    url: postUrl,
    mainEntityOfPage: { '@type': 'WebPage', '@id': postUrl },
    author: siteName ? { '@type': 'Organization', name: siteName } : undefined,
    publisher: siteName
      ? {
          '@type': 'Organization',
          name: siteName,
          logo: publisherLogoUrl ? { '@type': 'ImageObject', url: publisherLogoUrl } : undefined,
        }
      : undefined,
  };

  const date = formatDate(post.publishedAt);

  return (
    <>
      <div
        data-sanity={createDocDataAttribute(post).toString()}
        style={{ maxWidth: 760, margin: '0 auto', padding: '48px 20px' }}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <article aria-labelledby="post-title">
          <header style={{ marginBottom: 32 }}>
            {date && (
              <time
                dateTime={post.publishedAt ?? undefined}
                style={{ fontSize: 14, color: 'var(--text-muted, #9aa0a6)' }}
              >
                {date}
              </time>
            )}
            <h1
              id="post-title"
              style={{ margin: '8px 0 0', fontSize: 'clamp(26px, 5vw, 38px)', lineHeight: 1.2 }}
            >
              {post.title}
            </h1>
          </header>
          {post.coverImage && (
            <div
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: '16 / 9',
                marginBottom: 32,
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
              }}
            >
              <Image
                src={urlForImage(post.coverImage).width(1520).height(855).url()}
                alt={post.coverImage.alt || post.title || ''}
                fill
                sizes="(max-width: 800px) 100vw, 760px"
                style={{ objectFit: 'cover' }}
                priority
              />
            </div>
          )}
          <div style={{ fontSize: 17, lineHeight: 1.7 }}>
            <PortableText
              value={(post.body ?? []) as unknown as PortableTextBlock[]}
              components={portableTextComponents}
            />
          </div>
        </article>
        <BlogBookingCta />
      </div>
      <RelatedGuides posts={moreGuides} heading="More car care guides" eyebrow="Keep reading" />
    </>
  );
}
