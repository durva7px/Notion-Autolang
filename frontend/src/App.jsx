import LandingPage from './pages/LandingPage.jsx'
import AuthResultPage from './pages/AuthResultPage.jsx'
import FaqPage from './pages/FaqPage.jsx'
import PrivacyPage from './pages/PrivacyPage.jsx'
import BlogPage from './pages/BlogPage.jsx'
import BlogPostPage from './pages/BlogPostPage.jsx'
import { readAuthResult } from './lib/authResult.js'

const BLOG_POST = /^\/blog\/([^/]+)$/

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === '/faq') return <FaqPage />
  if (path === '/privacy') return <PrivacyPage />
  if (path === '/blog') return <BlogPage />
  const post = BLOG_POST.exec(path)
  if (post) return <BlogPostPage slug={decodeSlug(post[1])} />
  const authResult = readAuthResult(window.location.search)
  return authResult ? <AuthResultPage result={authResult} /> : <LandingPage />
}

// A malformed %-escape in the address shows "Post not found" instead of crashing.
function decodeSlug(raw) {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}
