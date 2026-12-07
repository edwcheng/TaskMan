import { describe, expect, it } from 'vitest'
import { renderMarkdown } from './markdown'

describe('renderMarkdown', () => {
  it('renders basic markdown to html', () => {
    const html = renderMarkdown('**bold** and _italic_')

    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<em>italic</em>')
  })

  it('strips script tags injected via raw html', () => {
    const html = renderMarkdown('<script>alert(1)</script>plain')

    expect(html).not.toContain('<script')
    expect(html).toContain('plain')
  })

  it('renders javascript: urls as inert text, never as a link', () => {
    const html = renderMarkdown('[click me](javascript:alert(1))')

    // linkify does not touch javascript:; DOMPurify leaves no executable href.
    expect(html).not.toContain('href="javascript:')
    expect(html).not.toContain('<a')
  })

  it('renders inline event-handler markup as escaped text', () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)">')

    // No element survives: the raw html is escaped by markdown-it.
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img')
  })

  it('adds target and rel to external links', () => {
    const html = renderMarkdown('[docs](https://example.com)')

    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it('renders fenced code blocks without executing html inside them', () => {
    const html = renderMarkdown('```\n<script>alert(1)</script>\n```')

    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('<script>')
  })

  it('highlight.js output is used for known languages', () => {
    const html = renderMarkdown('```js\nconst x = 1\n```')

    expect(html).toContain('hljs-')
    expect(html).toContain('const')
  })
})
