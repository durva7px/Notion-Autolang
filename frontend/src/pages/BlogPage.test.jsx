import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import App from '../App.jsx'
import { posts } from '../content/blog.js'
import { formatPostDate } from '../lib/blog.js'

function renderAt(path) {
  window.history.replaceState(null, '', path)
  return render(<App />)
}

describe('Blog list (/blog)', () => {
  it('has its own heading and title, not the landing page', () => {
    renderAt('/blog')

    expect(screen.getByRole('heading', { level: 1, name: /Notes from building AutoLang/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /How to Use/i })).toBeNull()
    expect(document.title).toBe('Blog · Notion AutoLang')
  })

  it('lists every published post, newest first, with its date and summary', () => {
    renderAt('/blog')
    const items = within(screen.getByRole('list', { name: 'Posts' })).getAllByRole('listitem')

    expect(posts.length).toBeGreaterThan(0)
    expect(items).toHaveLength(posts.length)
    posts.forEach((post, n) => {
      const link = within(items[n]).getByRole('link', { name: post.title })
      expect(link).toHaveAttribute('href', `/blog/${post.slug}`)
      expect(within(items[n]).getByText(formatPostDate(post.date))).toHaveAttribute('dateTime', post.date)
      expect(within(items[n]).getByText(post.summary)).toBeInTheDocument()
    })
  })

  it('works with a trailing slash', () => {
    renderAt('/blog/')

    expect(screen.getByRole('heading', { level: 1, name: /Notes from building AutoLang/i })).toBeInTheDocument()
  })
})

describe('Blog post (/blog/<slug>)', () => {
  const [post] = posts

  it("shows the post's title, date and body", () => {
    renderAt(`/blog/${post.slug}`)
    const article = screen.getByRole('article')

    expect(within(article).getByRole('heading', { level: 1, name: post.title })).toBeInTheDocument()
    expect(within(article).getByText(formatPostDate(post.date))).toHaveAttribute('dateTime', post.date)
    const sections = post.body.split('\n').filter(line => line.startsWith('## ')).length
    expect(within(article).getAllByRole('heading', { level: 2 })).toHaveLength(sections)
    expect(document.title).toBe(`${post.title} · Notion AutoLang`)
  })

  it('links back to all posts', () => {
    renderAt(`/blog/${post.slug}/`)

    expect(screen.getByRole('link', { name: /All posts/i })).toHaveAttribute('href', '/blog')
  })

  it('says so when no post has that address', () => {
    renderAt('/blog/no-such-post')

    expect(screen.getByRole('heading', { level: 1, name: /Post not found/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /All posts/i })).toHaveAttribute('href', '/blog')
    expect(screen.queryByRole('article')).toBeNull()
  })

  it('shows "Post not found" for a malformed address instead of crashing', () => {
    renderAt('/blog/%E0%A4%A')

    expect(screen.getByRole('heading', { level: 1, name: /Post not found/i })).toBeInTheDocument()
  })
})
