// Blog posts. Drafts (draft: true) are built only in local dev and on Cloudflare
// preview builds (any branch except main), never in production or in CI checks.
import { getCollection, type CollectionEntry } from 'astro:content';

const branch = process.env.WORKERS_CI_BRANCH;
export const SHOW_DRAFTS = import.meta.env.DEV || (!!branch && branch !== 'main');

export type Post = CollectionEntry<'posts'>;

export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('posts', ({ data }) => SHOW_DRAFTS || !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const postUrl = (post: Post) => `/blog/${post.id}/`;

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
