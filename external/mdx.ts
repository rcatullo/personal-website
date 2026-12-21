// Wrapper for next-mdx-remote + remark-math + rehype-katex — the only
// place those packages are imported.
import { compileMDX } from 'next-mdx-remote/rsc';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import type { KatexOptions } from './katex';
import type { ReactElement } from 'react';

/**
 * Compile MDX source (post content from the database) to React.
 * JS expressions in the source are never evaluated server-side
 * (blockJS/blockDangerousJS; default in next-mdx-remote v6, set
 * explicitly so it can't regress).
 */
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
    // next-mdx-remote's component map type is loose; callers pass the
    // site's MDX component overrides.
    components: components as never,
  });
  return content;
}
