import { listPosts } from '../lib/blog.js'

// Every .md file in ./blog is a post: see lib/blog.js for the header it needs.
// Vite bundles them at build time, so adding a post is just adding a file.
const files = import.meta.glob('./blog/*.md', { query: '?raw', import: 'default', eager: true })

/** Published posts, newest first. */
export const posts = listPosts(files)
