import { useEffect, useState } from 'react'
import Logo from '../ui/Logo.jsx'
import ResourcesMenu from './ResourcesMenu.jsx'
import { navLinks, faqLink, blogLink } from '../../content/landing.js'
import styles from './Header.module.css'

const isScrolled = () => window.scrollY > 8

// A home-page section counts as "where you are" while it covers a line a
// little below the sticky header (whose height differs on phones).
const MIN_READING_LINE = 140
const readingLine = () =>
  Math.max(MIN_READING_LINE, (document.querySelector('header')?.getBoundingClientRect().bottom ?? 0) + 24)

/** The page you're on, as one of the header's page links: FAQ or Blog. */
function currentPage() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === faqLink.href) return faqLink.href
  if (path === blogLink.href || path.startsWith(`${blogLink.href}/`)) return blogLink.href
  return null
}

/** On the home page, the nav link whose section is in view, or null. */
function currentSection() {
  if (window.location.pathname.replace(/\/+$/, '') !== '') return null
  const line = readingLine()
  const inView = navLinks.find(link => {
    if (link.external) return false
    const rect = document.getElementById(link.href.split('#')[1])?.getBoundingClientRect()
    return rect && rect.top <= line && rect.bottom > line
  })
  return inView?.href ?? null
}

/**
 * Sticky site header. `data-scrolled` adds a shadow and slims the bar once
 * content slides under it. The link for the page or section you're on gets
 * `aria-current`, which turns it magenta (issue #20).
 */
export default function Header() {
  const [scrolled, setScrolled] = useState(isScrolled)
  const [section, setSection] = useState(null)
  const page = currentPage()

  useEffect(() => {
    const onScroll = () => {
      setScrolled(isScrolled())
      setSection(currentSection())
    }
    // Arriving at /#demo scrolls the page, which fires this too.
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const linkProps = link => ({
    href: link.href,
    className: styles.link,
    ...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
    ...(link.href === page ? { 'aria-current': 'page' } : {}),
    ...(link.href === section ? { 'aria-current': 'location' } : {}),
  })

  return (
    <header className={styles.bar} data-scrolled={scrolled}>
      <div className={styles.header}>
        <Logo />
        <nav className={styles.nav} aria-label="Main">
          {navLinks.map(link => (
            <a key={link.label} {...linkProps(link)}>
              {link.label}
            </a>
          ))}
          <ResourcesMenu />
        </nav>
        <div className={styles.end}>
          {[blogLink, faqLink].map(link => (
            <a key={link.label} {...linkProps(link)}>
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </header>
  )
}
