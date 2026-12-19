import type { Metadata } from 'next';

// Editors often end a meta title with the brand. Those titles are returned as
// absolute so the root layout's `%s | siteName` template doesn't append it again.
export function pageTitle(
  title: string | null | undefined,
  siteName: string | null | undefined,
): Metadata['title'] {
  if (!title) return undefined;
  const name = siteName?.trim().toLowerCase();
  if (!name) return title;
  const lower = title.trim().toLowerCase();
  if (!lower.endsWith(name)) return title;
  const before = lower.slice(0, lower.length - name.length);
  const brandStandsAlone = before === '' || /[^a-z0-9]$/.test(before);
  return brandStandsAlone ? { absolute: title } : title;
}
