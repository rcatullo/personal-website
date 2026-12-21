

import { compileMDX } from 'next-mdx-remote/rsc';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import type { KatexOptions } from './external_katex';
import type { ReactElement } from 'react';

export async function compileMdx(
  source: string,
  components: Record<string, unknown>,
  katex: KatexOptions
): Promise<ReactElement> {
  const { content } = await compileMDX({
    source,
    options: {
      parseFrontmatter: false,
      blockJS: true,
      blockDangerousJS: true,
      mdxOptions: {
        remarkPlugins: [remarkMath],
        rehypePlugins: [[rehypeKatex, katex]],
      },
    },

    components: components as never,
  });
  return content;
}
