import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Markdown from './markdown.jsx'

const show = source => render(<Markdown source={source} />).container

describe('Markdown blocks', () => {
  it('turns # lines into headings of that level', () => {
    show('## Root cause\n\n### Lambda settings')

    expect(screen.getByRole('heading', { level: 2, name: 'Root cause' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Lambda settings' })).toBeInTheDocument()
  })

  it('joins lines into paragraphs, split by blank lines', () => {
    const container = show('First line\nsame paragraph.\n\nSecond paragraph.')
    const paragraphs = container.querySelectorAll('p')

    expect([...paragraphs].map(p => p.textContent)).toEqual(['First line same paragraph.', 'Second paragraph.'])
  })

  it('keeps a fenced code block exactly as written, with its language', () => {
    const code = 'def add(a, b):\n    return a ** b  # *not* italic\n\n<script>alert(1)</script>'
    const container = show('```python\n' + code + '\n```')
    const block = container.querySelector('pre > code')

    expect(block.textContent).toBe(code)
    expect(block).toHaveAttribute('data-language', 'python')
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('em')).toBeNull()
  })

  it('handles a code block with no language and no closing fence', () => {
    const container = show('```\nstill code')

    expect(container.querySelector('pre > code').textContent).toBe('still code')
    expect(container.querySelector('pre > code')).not.toHaveAttribute('data-language')
  })

  it('makes bulleted and numbered lists', () => {
    const container = show('- one\n- **two**\n* three\n\n1. first\n2. second')

    expect([...container.querySelectorAll('ul > li')].map(li => li.textContent)).toEqual(['one', 'two', 'three'])
    expect(container.querySelector('ul strong').textContent).toBe('two')
    expect([...container.querySelectorAll('ol > li')].map(li => li.textContent)).toEqual(['first', 'second'])
  })

  it('makes quotes, which can hold other blocks', () => {
    const container = show('> Reconnecting is not a fix.\n> It only re-syncs.\n>\n> - really')

    expect(container.querySelector('blockquote > p').textContent).toBe('Reconnecting is not a fix. It only re-syncs.')
    expect(container.querySelector('blockquote li').textContent).toBe('really')
  })

  it('makes a horizontal rule from ---', () => {
    expect(show('Above\n\n---\n\nBelow').querySelector('hr')).not.toBeNull()
  })

  it('shows HTML in a post as text instead of running it', () => {
    const container = show('<img src=x onerror="alert(1)"> and <b>bold</b>')

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('b')).toBeNull()
    expect(container.textContent).toContain('<b>bold</b>')
  })
})

describe('Markdown inline', () => {
  it('makes bold, italic and inline code', () => {
    const container = show('Some **bold**, *italic*, _also italic_ and `code *here*`.')

    expect(container.querySelector('strong').textContent).toBe('bold')
    expect([...container.querySelectorAll('em')].map(e => e.textContent)).toEqual(['italic', 'also italic'])
    expect(container.querySelector('code').textContent).toBe('code *here*')
  })

  it('leaves underscores inside words alone', () => {
    expect(show('Set SYNC_RETRY_DELAYS_MS here.').querySelector('em')).toBeNull()
  })

  it('opens outside links in a new tab and keeps site links in place', () => {
    show('See [the repo](https://github.com/durva7px/Notion-Autolang) or [the FAQ](/faq).')

    const repo = screen.getByRole('link', { name: 'the repo' })
    expect(repo).toHaveAttribute('href', 'https://github.com/durva7px/Notion-Autolang')
    expect(repo).toHaveAttribute('target', '_blank')
    expect(repo).toHaveAttribute('rel', 'noopener noreferrer')

    const faq = screen.getByRole('link', { name: 'the FAQ' })
    expect(faq).toHaveAttribute('href', '/faq')
    expect(faq).not.toHaveAttribute('target')
  })

  it('allows formatting inside link text', () => {
    show('[**bold** link](/blog)')

    expect(screen.getByRole('link', { name: 'bold link' }).querySelector('strong')).not.toBeNull()
  })

  it('refuses links that could run code', () => {
    const container = show('[click](javascript:alert(1)) [data](data:text/html,hi)')

    expect(screen.queryByRole('link')).toBeNull()
    expect(container.textContent).toContain('click')
  })

  it('shows images with their alt text', () => {
    show('![The popup showing Connected](/blog/popup.png)')

    expect(screen.getByRole('img', { name: 'The popup showing Connected' })).toHaveAttribute('src', '/blog/popup.png')
  })

  it('lets a backslash show a character as itself', () => {
    const container = show('Not \\*italic\\* at all')

    expect(container.querySelector('em')).toBeNull()
    expect(container.textContent).toBe('Not *italic* at all')
  })
})
