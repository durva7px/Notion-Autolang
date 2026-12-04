import { useEffect } from 'react'
import Header from '../components/layout/Header.jsx'
import Footer from '../components/layout/Footer.jsx'
import { posts } from '../content/blog.js'
import { formatPostDate } from '../lib/blog.js'
import Markdown from '../lib/markdown.jsx'
import styles from './BlogPage.module.css'

/** /blog/<slug>: one post, or "Post not found" for an address no post has. */
export default function BlogPostPage({ slug }) {
  const post = posts.find(p => p.slug === slug)

  useEffect(() => {
    const previous = document.title
    document.title = `${post ? post.title : 'Post not found'} · Notion AutoLang`
    return () => {
      document.title = previous
    }
  }, [post])

  return (
    <>
      <Header />
      <main className={styles.page}>
        {post ? (
          <article className={styles.article}>
            <a href="/blog" className={styles.back}>
              ← All posts
            </a>
            <time className={styles.date} dateTime={post.date}>
              {formatPostDate(post.date)}
            </time>
            <h1 className={styles.postTitle}>{post.title}</h1>
            <div className={styles.prose}>
              <Markdown source={post.body} />
            </div>
          </article>
        ) : (
          <div className={styles.article}>
            <a href="/blog" className={styles.back}>
              ← All posts
            </a>
            <h1 className={styles.postTitle}>Post not found</h1>
            <p className={styles.summary}>This post may have moved or been taken down.</p>
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}
