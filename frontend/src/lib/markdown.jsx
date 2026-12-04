// A small Markdown renderer for blog posts. It builds React elements directly
// (never innerHTML), so any HTML written in a post shows as text.
//
// Blocks: # headings, paragraphs, ``` code blocks ```, - / * / 1. lists (one
// level), > quotes, --- rules. Inline: **bold**, *italic* / _italic_, `code`,
// [links](url), ![images](url) and \ escapes. Not supported: tables, nested
// lists, raw HTML, reference-style links.

const FENCE = /^```\s*([\w+#.-]*)\s*$/
const FENCE_END = /^```\s*$/
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/
const RULE = /^(?:-{3,}|\*{3,}|_{3,})\s*$/
const QUOTE = /^>\s?/
const BULLET = /^[-*+]\s+(.*)$/
const NUMBERED = /^\d+[.)]\s+(.*)$/

/** Renders Markdown `source` as React elements. */
export default function Markdown({ source }) {
  return <>{renderBlocks(source.replace(/\r\n/g, '\n').split('\n'))}</>
}

function startsBlock(line) {
  return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || BULLET.test(line) || NUMBERED.test(line)
}

function renderBlocks(lines) {
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const key = blocks.length

    if (line.trim() === '') {
      i++
    } else if (FENCE.test(line)) {
      const language = FENCE.exec(line)[1]
      const code = []
      i++
      while (i < lines.length && !FENCE_END.test(lines[i])) code.push(lines[i++])
      i++ // the closing fence, if there is one
      blocks.push(
        <pre key={key}>
          <code {...(language ? { 'data-language': language } : {})}>{code.join('\n')}</code>
        </pre>
      )
    } else if (HEADING.test(line)) {
      const [, hashes, text] = HEADING.exec(line)
      const Tag = `h${hashes.length}`
      blocks.push(<Tag key={key}>{renderInline(text)}</Tag>)
      i++
    } else if (RULE.test(line)) {
      blocks.push(<hr key={key} />)
      i++
    } else if (QUOTE.test(line)) {
      const inner = []
      while (i < lines.length && QUOTE.test(lines[i])) inner.push(lines[i++].replace(QUOTE, ''))
      blocks.push(<blockquote key={key}>{renderBlocks(inner)}</blockquote>)
    } else if (BULLET.test(line) || NUMBERED.test(line)) {
      const marker = BULLET.test(line) ? BULLET : NUMBERED
      const items = []
      while (i < lines.length && lines[i].trim() !== '') {
        if (marker.test(lines[i])) items.push(marker.exec(lines[i])[1])
        else if (startsBlock(lines[i])) break
        else items[items.length - 1] += ' ' + lines[i].trim() // a wrapped item
        i++
      }
      const List = marker === BULLET ? 'ul' : 'ol'
      blocks.push(
        <List key={key}>
          {items.map((item, n) => (
            <li key={n}>{renderInline(item)}</li>
          ))}
        </List>
      )
    } else {
      const text = []
      while (i < lines.length && lines[i].trim() !== '' && !startsBlock(lines[i])) text.push(lines[i++].trim())
      blocks.push(<p key={key}>{renderInline(text.join(' '))}</p>)
    }
  }
  return blocks
}

// One pattern per inline form, tried left to right; earlier alternatives win at the same spot.
const URL = String.raw`((?:[^\s()]|\([^\s()]*\))+)`
const INLINE = new RegExp(
  [
    String.raw`\\([\\\`*_{}\[\]()#+\-.!>])`, // 1: escaped character
    String.raw`\`([^\`]+)\``, // 2: code
    String.raw`!\[([^\]]*)\]\(${URL}\)`, // 3, 4: image
    String.raw`\[((?:[^\[\]]|\[[^\]]*\])+)\]\(${URL}\)`, // 5, 6: link
    String.raw`\*\*(?=\S)(.+?)(?<=\S)\*\*`, // 7: bold
    String.raw`(?<!\w)__(?=\S)(.+?)(?<=\S)__(?!\w)`, // 8: bold
    String.raw`\*(?=[^\s*])(.+?)(?<=[^\s*])\*`, // 9: italic
    String.raw`(?<!\w)_(?=\S)(.+?)(?<=\S)_(?!\w)`, // 10: italic
  ].join('|'),
  'g'
)

function renderInline(text) {
  const parts = []
  let last = 0
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    parts.push(inlineElement(match, parts.length))
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

function inlineElement(m, key) {
  if (m[1] !== undefined) return m[1]
  if (m[2] !== undefined) return <code key={key}>{m[2]}</code>
  if (m[4] !== undefined) {
    return isSafeUrl(m[4]) ? <img key={key} src={m[4]} alt={m[3]} loading="lazy" /> : m[3]
  }
  if (m[6] !== undefined) {
    const label = renderInline(m[5])
    if (!isSafeUrl(m[6])) return <span key={key}>{label}</span>
    const external = /^https?:/i.test(m[6])
    return (
      <a key={key} href={m[6]} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {label}
      </a>
    )
  }
  const bold = m[7] ?? m[8]
  if (bold !== undefined) return <strong key={key}>{renderInline(bold)}</strong>
  return <em key={key}>{renderInline(m[9] ?? m[10])}</em>
}

/** Web and mail links, and links within the site. Never javascript:, data: and the like. */
function isSafeUrl(url) {
  return /^(https?:|mailto:)/i.test(url) || /^(\/(?!\/)|#|\.\.?\/)/.test(url)
}
