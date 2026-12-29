// 技術筆記（部落格）內容集合：src/content/notes/<zh|en>/<slug>.md
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    series: z.enum(['vsphere', 'linux', 'automation', 'monitoring', 'tanzu', 'harbor', 'container', 'k8s']),
    order: z.number(),
    tags: z.array(z.string()).default([]),
  }),
});

export const collections = { notes };
