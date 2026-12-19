import Image from 'next/image';
import Link from 'next/link';
import { Card } from '@/components/atoms/Card';
import { formatDate } from '@/lib/formatDate';

type BlogPostCardProps = {
  title: string;
  slug: string;
  excerpt: string;
  coverImageUrl?: string;
  coverImageAlt?: string;
  publishedAt?: string;
  /** h3 when the card sits under a section's own h2. */
  headingLevel?: 'h2' | 'h3';
};

export function BlogPostCard({
  title,
  slug,
  excerpt,
  coverImageUrl,
  coverImageAlt,
  publishedAt,
  headingLevel = 'h2',
}: BlogPostCardProps) {
  const date = formatDate(publishedAt);
  const Heading = headingLevel;

  return (
    <Card padding={0} className="overflow-hidden h-full">
      {coverImageUrl && (
        <div className="relative w-full aspect-video">
          <Image
            src={coverImageUrl}
            alt={coverImageAlt || title}
            fill
            sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, 33vw"
            className="object-cover aspect-video"
          />
        </div>
      )}
      <div className="flex flex-col gap-[10px] p-[22px]">
        {date && (
          <time dateTime={publishedAt} className="text-[13px] text-muted">
            {date}
          </time>
        )}
        <Heading className="m-0 text-xl leading-[1.3]">
          {/* The ::after stretches the click target over the whole card while
              the link's accessible name stays just the title. */}
          <Link
            href={`/blog/${slug}`}
            className="no-underline text-inherit after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-current"
          >
            {title}
          </Link>
        </Heading>
        <p className="m-0 text-[15px] leading-[1.55] text-muted">{excerpt}</p>
      </div>
    </Card>
  );
}
