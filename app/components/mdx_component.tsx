import Link from 'next/link'
import Image from 'next/image'
import React from 'react'
import { highlightCode } from 'external/external_highlight'
import {
  getKatexOptions,
  katexCssHref,
  katexCssIntegrity,
} from 'external/external_katex'
import { compileMdx } from 'external/external_mdx'
import CopyButton from './ui/ui_copy_button'
import { slugify } from 'app/utils/slugify'
import {
  checkIsSafeImageSrc,
  checkIsSafeLinkHref,
  checkIsSafeQuiverSrc,
} from 'services/mdx_service'

export function Inert(props) {
  return <>{props.children}</>
}

export function Quiver({ src }) {
  if (!checkIsSafeQuiverSrc(src)) {
    return null
  }
  return (
    <div className="flex justify-center">
      <iframe className="relative quiver-embed rounded-lg border-none size-full" src={src} sandbox="allow-scripts" loading="lazy" referrerPolicy="no-referrer" title="Quiver diagram"/>
    </div>
  )
}

export function Table({ data }) {

  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return null }
  }
  if (!data || !Array.isArray(data.headers) || !Array.isArray(data.rows)) return null
  let headers = data.headers.map((header, index) => (
    <th key={index}>{typeof header === 'string' || typeof header === 'number' ? header : ''}</th>
  ))
  let rows = data.rows.map((row, index) => (
    <tr key={index}>
      {Array.isArray(row) ? row.map((cell, cellIndex) => (
        <td key={cellIndex}>{typeof cell === 'string' || typeof cell === 'number' ? cell : ''}</td>
      )) : null}
    </tr>
  ))

  return (
    <table>
      <thead>
        <tr>{headers}</tr>
      </thead>
      <tbody>{rows}</tbody>
    </table>
  )
}

export function CustomLink(props) {
  const href = props.href

  if (!checkIsSafeLinkHref(href)) {
    return (
      <a className={props.className} title={props.title}>
        {props.children}
      </a>
    )
  }

  if (href.startsWith('/')) {
    return (
      <Link href={href} className={props.className} title={props.title}>
        {props.children}
      </Link>
    )
  }

  if (/^https?:/i.test(href)) {
    return (
      <a href={href} className={props.className} title={props.title} target="_blank" rel="noopener noreferrer">
        {props.children}
      </a>
    )
  }

  return (
    <a href={href} className={props.className} title={props.title}>
      {props.children}
    </a>
  )
}

export function SafeImage(props) {
  if (!checkIsSafeImageSrc(props.src)) {
    return null
  }
  return (
    <img
      src={props.src}
      alt={typeof props.alt === 'string' ? props.alt : ''}
      title={props.title}
      className={props.className}
      width={props.width}
      height={props.height}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
    />
  )
}

export function RoundedImage(props) {
  if (!checkIsSafeImageSrc(props.src)) {
    return null
  }
  return (
    <Image
      src={props.src}
      alt={typeof props.alt === 'string' ? props.alt : ''}
      width={props.width}
      height={props.height}
      className="rounded-lg"
    />
  )
}

export function Code({ children, className }) {
  if (typeof children !== 'string') {
    return <code className={className}>{children}</code>
  }
  const isInline = !children.includes('\n') &&
                   !className?.includes('block') &&
                   !className?.includes('code-container');

  if (isInline) {
    let codeHTML = highlightCode(children)
    return <code className="px-1 py-0.5 rounded-lg bg-surface-muted dark:bg-surface-muted-on-dark" dangerouslySetInnerHTML={{ __html: codeHTML }} />
  }

  let codeHTML = highlightCode(children)
  return (
    <div className="relative group code-container">
      <CopyButton textToCopy={children.trim()} />
      <code className={className} dangerouslySetInnerHTML={{ __html: codeHTML }} />
    </div>
  )
}

export function createHeading(level) {
  const Heading = ({ children }) => {
    let slug = slugify(children)
    return React.createElement(
      `h${level}`,
      { id: slug },
      [
        React.createElement('a', {
          href: `#${slug}`,
          key: `link-${slug}`,
          className: 'anchor',
        }),
      ],
      children
    )
  }

  Heading.displayName = `Heading${level}`

  return Heading
}

export function Strong(props) {
  return <strong className="font-semiboldfont-bold bg-clip-text text-transparent bg-gradient-to-r from-light-platinum via-light-aztec-gold to-light-dirty-brown dark:from-dirty-brown dark:via-aztec-gold dark:to-platinum">{props.children}</strong>
}

export function Blockquote(props) {
  return (
    <blockquote className="border-l-4 border-gradient-b-brown-platinum pl-4 md:mx-5">
      {props.children}
    </blockquote>
  )
}

export function OrderedList(props) {
  return (
    <ol className="latex-style">
      {props.children}
    </ol>
  )
}

export const components = {
  h1: createHeading(1),
  h2: createHeading(2),
  h3: createHeading(3),
  h4: createHeading(4),
  h5: createHeading(5),
  h6: createHeading(6),
  Image: RoundedImage,
  img: SafeImage,
  a: CustomLink,
  code: Code,
  strong: Strong,
  blockquote: Blockquote,
  ol: OrderedList,
  script: Inert,
  iframe: Inert,
  style: Inert,
  meta: Inert,
  link: Inert,
  form: Inert,
  input: Inert,
  button: Inert,
  object: Inert,
  embed: Inert,
  base: Inert,
  title: Inert,
  Table,
  Quiver,
}

export async function CustomMDX(post) {
  const content = await compileMdx(post, components, await getKatexOptions())
  return (
    <>
      {content}
      <link rel="stylesheet" href={katexCssHref} integrity={katexCssIntegrity} crossOrigin="anonymous" />
    </>
  )
}
