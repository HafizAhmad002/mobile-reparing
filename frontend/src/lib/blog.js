// The blog. The first half is the owner's side (every post, drafts too, for the admin panel); the
// second half is what visitors see (published posts only, from /api/blog).
import { useEffect, useState } from 'react'
import { api, attempt } from './api'
import { createResource } from './resource'
import { toast } from '../components/ui/Toast'

// A web address from a title: "Is your phone wet?" -> "is-your-phone-wet". The server makes the
// same one when the address is left empty; this one only shows it while typing.
export function slugify(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

// Newest change first: [{ id, title, slug, status, publishedAt, updatedAt, image, category, ... }]
export const blogResource = createResource(() => api('/admin/blog', { admin: true }), [])
export const useBlogPosts = () => blogResource.use()

export const loadPost = (id) => api(`/admin/blog/${id}`, { admin: true })

// Create (id empty) or change a post, then refresh the list. Returns { ok, data } like attempt().
export const savePost = (id, body) => attempt(async () => {
  const post = await api(id ? `/admin/blog/${id}` : '/admin/blog', { method: id ? 'PATCH' : 'POST', body, admin: true })
  await blogResource.refresh()
  return post
})

export const deletePost = (id) => attempt(async () => {
  await api(`/admin/blog/${id}`, { method: 'DELETE', admin: true })
  await blogResource.refresh()
  toast('Post deleted')
})

// The featured picture. The server makes it a WebP at most 1600 px wide: { link, url }.
export const uploadImage = (file) => attempt(() => {
  const form = new FormData()
  form.append('file', file)
  return api('/admin/blog/image', { method: 'POST', form, admin: true })
})
// A picture that was uploaded but never saved with a post (cancelled or replaced)
export const discardImage = (link) => api(`/admin/blog/image?link=${encodeURIComponent(link)}`, { method: 'DELETE', admin: true }).catch(() => {})

// The article as visitors will read it. The server does it, so the preview is exactly what is saved.
export const previewHtml = (body, signal) => api('/admin/blog/preview', { method: 'POST', body: { body }, admin: true, signal }).then((r) => r.html)

// Markdown toolbar. Each takes the text and the selection and returns the new text and selection.
const lineStart = (text, i) => text.lastIndexOf('\n', i - 1) + 1
const lineEnd = (text, i) => { const n = text.indexOf('\n', i); return n === -1 ? text.length : n }
export const MARKDOWN = {
  bold(text, start, end) {
    const chosen = text.slice(start, end) || 'bold text'
    const value = `${text.slice(0, start)}**${chosen}**${text.slice(end)}`
    return { value, start: start + 2, end: start + 2 + chosen.length }
  },
  link(text, start, end) {
    const chosen = text.slice(start, end) || 'link text'
    const value = `${text.slice(0, start)}[${chosen}](https://)${text.slice(end)}`
    const at = start + chosen.length + 3 // select "https://" so it can be typed over
    return { value, start: at, end: at + 8 }
  },
  heading(text, start, end) {
    const from = lineStart(text, start)
    const to = lineEnd(text, end)
    const lines = text.slice(from, to).split('\n')
    const has = lines.every((l) => l.startsWith('## '))
    const next = lines.map((l) => (has ? l.slice(3) : `## ${l.replace(/^#+\s*/, '')}`)).join('\n')
    return { value: text.slice(0, from) + next + text.slice(to), start: from, end: from + next.length }
  },
  bullets(text, start, end) {
    const from = lineStart(text, start)
    const to = lineEnd(text, end)
    const lines = text.slice(from, to).split('\n')
    const has = lines.every((l) => l.startsWith('- '))
    const next = lines.map((l) => (has ? l.slice(2) : `- ${l}`)).join('\n')
    return { value: text.slice(0, from) + next + text.slice(to), start: from, end: from + next.length }
  },
}

/* -------------------------------- visitors -------------------------------- */
let listCache = null // the last list, so going back to /blog shows it at once (and is refreshed)

// { status: 'loading' | 'ready' | 'error', posts }. Newest first.
export function usePublishedPosts() {
  const [state, setState] = useState(() => (listCache ? { status: 'ready', posts: listCache } : { status: 'loading', posts: [] }))
  useEffect(() => {
    let live = true
    api('/blog')
      .then((posts) => { listCache = posts; if (live) setState({ status: 'ready', posts }) })
      .catch(() => { if (live) setState((s) => (s.status === 'ready' ? s : { status: 'error', posts: [] })) })
    return () => { live = false }
  }, [])
  return state
}

// One published post: { status: 'loading' | 'ready' | 'missing' | 'error', post }.
// An old address of a moved post comes back as the post with its new `slug` (the server redirects).
export function usePublishedPost(slug) {
  const [state, setState] = useState({ slug, status: 'loading', post: null })
  useEffect(() => {
    let live = true
    api(`/blog/${encodeURIComponent(slug)}`)
      .then((post) => { if (live) setState({ slug, status: 'ready', post }) })
      .catch((error) => { if (live) setState({ slug, status: error.status === 404 ? 'missing' : 'error', post: null }) })
    return () => { live = false }
  }, [slug])
  return state.slug === slug ? state : { slug, status: 'loading', post: null }
}
