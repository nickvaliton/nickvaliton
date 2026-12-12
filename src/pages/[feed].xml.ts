// RSS feed at /rss.xml. Generated only when there is at least one post, so
// production has no empty feed (the <head> link appears at the same time).
import rss from '@astrojs/rss';
import type { APIRoute, GetStaticPaths } from 'astro';
import { getPosts, postUrl } from '../data/posts';

export const getStaticPaths = (async () => {
  return (await getPosts()).length ? [{ params: { feed: 'rss' } }] : [];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  return rss({
    title: 'Nick Valiton: Blog',
    description: 'SEO and AI search, in practice.',
    site: site!,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: postUrl(post),
    })),
  });
};
