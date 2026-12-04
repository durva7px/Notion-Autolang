// Blog posts are Markdown files in src/content/blog/. Each starts with a header:
//
//   ---
//   title: Why syncs failed with a 500
//   date: 2026-12-04
//   summary: One or two sentences for the list page.
//   draft: true          (optional: leaves the post off the site)
//   ---
//
// The slug (/blog/<slug>) is the file name without `.md` and without an
// optional leading date, so `2026-12-04-sync-timeouts.md` is /blog/sync-timeouts.

const HEADER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const REQUIRED = ['title', 'date', 'summary']

/** Reads one post file. Throws, naming the file, when its header is missing or wrong. */
export function parsePost(path, raw) {
  const file = path.split('/').pop()
  const problem = message => new Error(`Blog post ${file}: ${message}`)

  const match = HEADER.exec(raw)
  if (!match) throw problem('needs a header between --- lines (title, date, summary)')

  const fields = {}
  for (const line of match[1].split(/\r?\n/)) {
    const colon = line.indexOf(':')
    if (colon === -1) continue
    fields[line.slice(0, colon).trim()] = unquote(line.slice(colon + 1).trim())
  }

  for (const key of REQUIRED) {
    if (!fields[key]) throw problem(`the header needs a ${key}`)
  }
  if (!ISO_DATE.test(fields.date)) throw problem(`the date must look like 2026-12-04, not "${fields.date}"`)

  return {
    slug: file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, ''),
    title: fields.title,
    date: fields.date,
    summary: fields.summary,
    draft: fields.draft === 'true',
    body: raw.slice(match[0].length).replace(/\r\n/g, '\n').trim(),
  }
}

/** Published posts from `{ path: raw }`, newest first. Drafts are left out. */
export function listPosts(files) {
  const posts = Object.entries(files).map(([path, raw]) => parsePost(path, raw))

  const seen = new Set()
  for (const { slug } of posts) {
    if (seen.has(slug)) throw new Error(`Two blog posts have the slug "${slug}"; rename one file.`)
    seen.add(slug)
  }

  return posts
    .filter(post => !post.draft)
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title))
}

/** `2026-12-04` → `4 December 2026`, read as a calendar date (no time zone shift). */
export function formatPostDate(date) {
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day))
  )
}

function unquote(value) {
  return /^(["']).*\1$/.test(value) ? value.slice(1, -1) : value
}
