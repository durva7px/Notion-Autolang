import { useEffect } from 'react'
import Header from '../components/layout/Header.jsx'
import Footer from '../components/layout/Footer.jsx'
import { posts } from '../content/blog.js'
import { formatPostDate } from '../lib/blog.js'
import styles from './BlogPage.module.css'

/** /blog: every published post, newest first. */
export default function BlogPage() {
  useEffect(() => {
    const previous = document.title
    document.title = 'Blog · Notion AutoLang'
    return () => {
      document.title = previous
    }
  }, [])

  return (
    <>
      <Header />
      <main>
        <section className={styles.hero} data-section="blog">
          <div className={styles.inner}>
            <p className={styles.eyebrow}>Blog</p>
            <h1 className={styles.heading}>
              <span className={styles.lineOne}>Notes from</span>{' '}
              <span className={styles.lineTwo}>
                building AutoLang<span className={styles.dot}>.</span>
              </span>
            </h1>
            <p className={styles.intro}>
              Bugs we chased, how they were fixed, and what we learned building a Chrome extension for Notion.
            </p>
          </div>
        </section>

        <ul className={styles.list} aria-label="Posts">
          {posts.map(post => (
            <li key={post.slug} className={styles.card}>
              <time className={styles.date} dateTime={post.date}>
                {formatPostDate(post.date)}
              </time>
              <h2 className={styles.title}>
                <a href={`/blog/${post.slug}`} className={styles.titleLink}>
                  {post.title}
                </a>
              </h2>
              <p className={styles.summary}>{post.summary}</p>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  )
}
