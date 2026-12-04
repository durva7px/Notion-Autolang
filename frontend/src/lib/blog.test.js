import { describe, it, expect } from 'vitest'
import { parsePost, listPosts, formatPostDate } from './blog.js'

const post = ({ title = 'Hello', date = '2026-12-04', summary = 'A first post.', extra = '' } = {}, body = 'Body text.') =>
  `---\ntitle: ${title}\ndate: ${date}\nsummary: ${summary}\n${extra}---\n\n${body}\n`

describe('parsePost', () => {
  it('reads the header and takes the slug from the file name', () => {
    const parsed = parsePost('./2026-12-04-fixing-sync-timeouts.md', post({}, '## Heading\n\nText.'))

    expect(parsed).toEqual({
      slug: 'fixing-sync-timeouts',
      title: 'Hello',
      date: '2026-12-04',
      summary: 'A first post.',
      draft: false,
      body: '## Heading\n\nText.',
    })
  })

  it('keeps colons inside a value and strips surrounding quotes', () => {
    const parsed = parsePost('./a.md', post({ title: '"Why sync failed: a timeout story"' }))

    expect(parsed.title).toBe('Why sync failed: a timeout story')
  })

  it('reads draft: true', () => {
    expect(parsePost('./a.md', post({ extra: 'draft: true\n' })).draft).toBe(true)
  })

  it('works with Windows line endings', () => {
    const parsed = parsePost('./a.md', post().replace(/\n/g, '\r\n'))

    expect(parsed.title).toBe('Hello')
    expect(parsed.body).toBe('Body text.')
  })

  it.each([
    ['no header', 'Just text.', /header/],
    ['no title', '---\ndate: 2026-12-04\nsummary: x\n---\nBody', /title/],
    ['a bad date', post({ date: '4 Dec 2026' }), /date/],
  ])('names the file when a post has %s', (_case, raw, problem) => {
    expect(() => parsePost('./broken-post.md', raw)).toThrow(/broken-post\.md/)
    expect(() => parsePost('./broken-post.md', raw)).toThrow(problem)
  })
})

describe('listPosts', () => {
  const files = {
    './older.md': post({ title: 'Older', date: '2026-11-01' }),
    './newer.md': post({ title: 'Newer', date: '2026-12-04' }),
    './unfinished.md': post({ title: 'Unfinished', date: '2026-12-10', extra: 'draft: true\n' }),
  }

  it('lists posts newest first', () => {
    expect(listPosts(files).map(p => p.title)).toEqual(['Newer', 'Older'])
  })

  it('leaves drafts out', () => {
    expect(listPosts(files).map(p => p.slug)).not.toContain('unfinished')
  })

  it('refuses two posts with the same slug', () => {
    expect(() =>
      listPosts({ './2026-01-01-same.md': post(), './2026-02-01-same.md': post() })
    ).toThrow(/same/)
  })
})

describe('formatPostDate', () => {
  it('writes the date out in full, without shifting it by time zone', () => {
    expect(formatPostDate('2026-12-04')).toBe('4 December 2026')
    expect(formatPostDate('2026-01-01')).toBe('1 January 2026')
  })
})
