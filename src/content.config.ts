import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Blog posts: src/content/posts/<slug>.md -> /blog/<slug>/
// A missing or out-of-range field fails the build.
const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(), // H1 and blog index title
      seoTitle: z.string().max(60).optional(), // <title>; defaults to "<title> | Nick Valiton"
      description: z.string().min(50).max(160), // meta description and index summary
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      image: image().optional(), // social share image; defaults to the headshot
      imageAlt: z.string().optional(),
      draft: z.boolean().default(false),
    }),
});

export const collections = { posts };
