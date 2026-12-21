import Link from 'next/link'
import Image from 'next/image'
import React from 'react'
import { highlightCode } from 'external/highlight'
import { katexCSS, katexOptions } from 'external/katex'
import { compileMdx } from 'external/mdx'
import CopyButton from './ui/copy-button'


function Quiver({ src }) {
  return (
    <div className="flex justify-center">
      <iframe className="relative quiver-embed rounded-lg border-none size-full" src={src} sandbox="allow-scripts allow-same-origin" loading="lazy" title="Quiver diagram"/>
    </div>
  )
}

function Table({ data }) {
  // JS expressions in post content are blocked (blockJS), so
  // <Table data={{...}} /> no longer reaches this component. Pass data as
  // a JSON string instead: <Table data='{"headers":[...],"rows":[[...]]}' />
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return null }
  }
  if (!data || !Array.isArray(data.headers) || !Array.isArray(data.rows)) return null
  let headers = data.headers.map((header, index) => (
    <th key={index}>{header}</th>
  ))
  let rows = data.rows.map((row, index) => (
    <tr key={index}>
      {row.map((cell, cellIndex) => (
        <td key={cellIndex}>{cell}</td>
      ))}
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

function CustomLink(props) {
  let href = props.href

  if (href.startsWith('/')) {
    return (
      <Link href={href} {...props}>
        {props.children}
      </Link>
    )
  }

  if (href.startsWith('#')) {
    return <a {...props} />
  }

  return <a target="_blank" rel="noopener noreferrer" {...props} />
}

function RoundedImage(props) {
  return <Image alt={props.alt} className="rounded-lg" {...props} />
}

function Code({ children, ...props }) {
  const isInline = typeof children === 'string' && 
                   !children.includes('\n') && 
                   !props.className?.includes('block') &&
                   !props.className?.includes('code-container');
  
  if (isInline) {
    let codeHTML = highlightCode(children)
    return <code className="px-1 py-0.5 rounded-lg bg-surface-muted dark:bg-surface-muted-on-dark" dangerouslySetInnerHTML={{ __html: codeHTML }} {...props} />
  }
  
  let codeHTML = highlightCode(children)
  return (
    <div className="relative group code-container">
      <CopyButton textToCopy={children.trim()} />
      <code dangerouslySetInnerHTML={{ __html: codeHTML }} {...props} />
    </div>
  )
}

export function slugify(str) {
  return str
    .toString()
    .toLowerCase()
    .trim() // Remove whitespace from both ends of a string
    .replace(/\s+/g, '-') // Replace spaces with -
    .replace(/&/g, '-and-') // Replace & with 'and'
    .replace(/[^\w\-]+/g, '') // Remove all non-word characters except for -
    .replace(/\-\-+/g, '-') // Replace multiple - with single -
}

function createHeading(level) {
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

function Strong(props) {
  return <strong className="font-semiboldfont-bold bg-clip-text text-transparent bg-gradient-to-r from-light-platinum via-light-aztec-gold to-light-dirty-brown dark:from-dirty-brown dark:via-aztec-gold dark:to-platinum" {...props} />
}

function Blockquote(props) {
  return (
    <blockquote className="border-l-4 border-gradient-b-brown-platinum pl-4 md:mx-5">
      {props.children}
    </blockquote>
  )
}

function OrderedList(props) {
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
  a: CustomLink,
  code: Code,
  strong: Strong,
  blockquote: Blockquote,
  ol: OrderedList,
  Table,
  Quiver,
}

export async function CustomMDX(post) {
  return compileMdx(post + katexCSS, components, await katexOptions())
}
