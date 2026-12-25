import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CustomLink,
  Quiver,
  RoundedImage,
  SafeImage,
  components,
} from 'app/components/mdx_component';

describe('components dangerous elements', () => {
  it('should map dangerous elements to an inert renderer', () => {
    const names = [
      'script',
      'iframe',
      'style',
      'meta',
      'link',
      'form',
      'input',
      'button',
      'object',
      'embed',
      'base',
      'title',
    ] as const;
    for (const name of names) {
      const Component = components[name] as React.ComponentType<{
        children?: React.ReactNode;
        src?: string;
        href?: string;
      }>;
      const html = renderToStaticMarkup(
        React.createElement(
          Component,
          { src: 'https://evil.example/x.js', href: 'https://evil.example' },
          'kept text'
        )
      );
      expect(html).toBe('kept text');
      expect(html).not.toContain(`<${name}`);
    }
  });
});

describe('CustomLink', () => {
  it('should enforce target and rel on external links after any spread', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        CustomLink,
        {
          href: 'https://example.com',
          target: '_self',
          rel: 'opener',
          onClick: 'alert(1)',
        },
        'external'
      )
    );
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain('opener"');
    expect(html).not.toContain('onclick');
  });

  it('should render scriptable and protocol-relative hrefs without an href', () => {
    for (const href of [
      'javascript:alert(1)',
      'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
      'vbscript:msgbox(1)',
      '//evil.example/x',
    ]) {
      const html = renderToStaticMarkup(
        React.createElement(CustomLink, { href }, 'click')
      );
      expect(html).not.toContain('href=');
      expect(html).toContain('click');
    }
  });

  it('should keep relative and fragment hrefs', () => {
    expect(
      renderToStaticMarkup(
        React.createElement(CustomLink, { href: '/stacks/bert' }, 'post')
      )
    ).toContain('href="/stacks/bert"');
    expect(
      renderToStaticMarkup(
        React.createElement(CustomLink, { href: '#section' }, 'jump')
      )
    ).toContain('href="#section"');
  });
});

describe('SafeImage', () => {
  it('should render https and relative images only', () => {
    expect(
      renderToStaticMarkup(
        React.createElement(SafeImage, {
          src: 'https://example.com/a.png',
          alt: 'a',
        })
      )
    ).toContain('src="https://example.com/a.png"');
    expect(
      renderToStaticMarkup(
        React.createElement(SafeImage, { src: '/images/a.png', alt: 'a' })
      )
    ).toContain('src="/images/a.png"');
    for (const src of [
      'http://example.com/a.png',
      'data:image/svg+xml,<svg onload=alert(1)>',
      '//evil.example/a.png',
      'javascript:alert(1)',
    ]) {
      expect(
        renderToStaticMarkup(React.createElement(SafeImage, { src, alt: 'a' }))
      ).toBe('');
    }
  });
});

describe('RoundedImage', () => {
  it('should reject unsafe sources', () => {
    expect(
      renderToStaticMarkup(
        React.createElement(RoundedImage, {
          src: 'data:image/svg+xml,<svg onload=alert(1)>',
          alt: 'a',
          width: 10,
          height: 10,
        })
      )
    ).toBe('');
  });
});

describe('Quiver', () => {
  it('should embed only q.uiver.app with scripts-only sandbox', () => {
    const html = renderToStaticMarkup(
      React.createElement(Quiver, { src: 'https://q.uiver.app/#q=abc' })
    );
    expect(html).toContain('src="https://q.uiver.app/#q=abc"');
    expect(html).toContain('sandbox="allow-scripts"');
    expect(html).not.toContain('allow-same-origin');
    expect(
      renderToStaticMarkup(
        React.createElement(Quiver, { src: 'https://evil.example/#q=abc' })
      )
    ).toBe('');
  });
});
