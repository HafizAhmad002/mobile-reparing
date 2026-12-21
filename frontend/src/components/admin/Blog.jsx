import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bold, Clock, Eye, Heading2, Link2, List, Pencil, Plus, Trash2 } from 'lucide-react'
import Button from '../ui/Button'
import Field from '../ui/Field'
import Select from '../ui/Select'
import Modal from '../ui/Modal'
import BlogBody from '../BlogBody'
import { toast } from '../ui/Toast'
import { servicePages } from '../../data/servicePages'
import { MARKDOWN, deletePost, discardImage, loadPost, previewHtml, savePost, slugify, uploadImage, useBlogPosts } from '../../lib/blog'
import { Card } from './shared'

const SERVICE_OPTIONS = [{ value: '', label: 'None' }, ...servicePages.map((s) => ({ value: s.slug, label: s.name }))]
const CATEGORY_HINTS = ['Screen', 'Battery', 'Water damage', 'Tips', 'About our repairs']
const SITE = 'fixzeno.co.uk/blog/'
const date = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
// <input type="datetime-local"> wants "2026-11-26T14:30" in local time
const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }

// While typing an address a trailing "-" is kept (it is removed on save), so "my-new" can be typed
const typedSlug = (text) => text.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-/, '').slice(0, 80)

const EMPTY = { title: '', slug: '', metaTitle: '', metaDescription: '', excerpt: '', body: '', category: '', image: '', imageAlt: '', relatedService: '', status: 'draft', publishedAt: '', author: '' }

function StatusTag({ status }) {
  const live = status === 'published'
  return <span className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold ${live ? 'bg-success-tint text-success' : 'bg-band text-muted'}`}>{live ? 'Published' : 'Draft'}</span>
}

// "123 / 160" under a field
const Counter = ({ value, max }) => <p className={`mt-1 text-right text-xs ${value.length > max - 10 ? 'font-semibold text-warning' : 'text-muted'}`} aria-live="off">{value.length} / {max}</p>

// How the article will look to a visitor (the details come from the form, the text from the server)
function ArticlePreview({ post, html }) {
  return (
    <article>
      <div className="flex items-center gap-3 text-xs">
        {post.category && <span className="rounded-lg bg-tint px-3 py-1 font-semibold text-accent">{post.category}</span>}
        <span className="inline-flex items-center gap-1 text-muted"><Clock size={13} aria-hidden="true" /> Preview</span>
      </div>
      <h3 className="mt-3 text-3xl font-bold leading-tight tracking-[-0.02em]">{post.title || 'Untitled'}</h3>
      {post.image && <img src={post.image} alt={post.imageAlt} className="mt-5 h-[220px] w-full rounded-xl object-cover" />}
      <BlogBody html={html} className="mt-6" />
    </article>
  )
}

function PostEditor({ id, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY)
  const [loaded, setLoaded] = useState(!id)
  const [original, setOriginal] = useState(null) // the post as saved
  const [slugTouched, setSlugTouched] = useState(Boolean(id))
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [html, setHtml] = useState('')
  const [previewing, setPreviewing] = useState(false)
  const posts = useBlogPosts()
  const box = useRef(null)
  const uploads = useRef([]) // pictures sent to the server in this session: { url, link }
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  useEffect(() => {
    if (!id) return
    let live = true
    loadPost(id).then((post) => {
      if (!live) return
      setOriginal(post)
      setForm({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, post[k] ?? ''])), publishedAt: toLocalInput(post.publishedAt) })
      setLoaded(true)
    }).catch((error) => { toast(error.message, { tone: 'error' }); onClose() })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  // The article as visitors will read it, made by the server a moment after you stop typing
  useEffect(() => {
    if (!form.body.trim()) return
    const stop = new AbortController()
    const timer = setTimeout(() => previewHtml(form.body, stop.signal).then(setHtml).catch(() => {}), 350)
    return () => { clearTimeout(timer); stop.abort() }
  }, [form.body])

  const shownHtml = form.body.trim() ? html : ''
  const categories = useMemo(() => [...new Set([...CATEGORY_HINTS, ...posts.map((p) => p.category).filter(Boolean)])], [posts])
  const everPublished = Boolean(original?.publishedAt)
  const slugChanged = Boolean(original) && form.slug !== original.slug
  const missingForPublish = !form.body.trim() ? 'Write the article before publishing.' : !form.metaDescription.trim() ? 'Add a meta description (for Google) before publishing.' : ''
  const problem = !form.title.trim() ? 'Give the post a title.' : form.image && !form.imageAlt.trim() ? 'Describe the picture (alt text). It helps Google and people using screen readers.' : ''

  const onTitle = (title) => set(slugTouched ? { title } : { title, slug: slugify(title) })

  function format(kind) {
    const area = box.current
    if (!area) return
    const next = MARKDOWN[kind](form.body, area.selectionStart, area.selectionEnd)
    set({ body: next.value })
    requestAnimationFrame(() => { area.focus(); area.setSelectionRange(next.start, next.end) })
  }

  async function pickImage(file) {
    if (!file) return
    setUploading(true)
    const result = await uploadImage(file)
    setUploading(false)
    if (!result.ok) return
    const { link, url } = result.data
    const previous = uploads.current.find((u) => u.url === form.image)
    if (previous) { discardImage(previous.link); uploads.current = uploads.current.filter((u) => u !== previous) }
    uploads.current.push({ link, url })
    set({ image: url })
  }

  function removeImage() {
    const previous = uploads.current.find((u) => u.url === form.image)
    if (previous) { discardImage(previous.link); uploads.current = uploads.current.filter((u) => u !== previous) }
    set({ image: '', imageAlt: '' })
  }

  function leave() {
    uploads.current.filter((u) => u.url !== original?.image).forEach((u) => discardImage(u.link))
    uploads.current = []
    onClose()
  }

  async function save(status) {
    setBusy(true)
    const body = {
      title: form.title.trim(), slug: form.slug.replace(/-+$/, ''), metaTitle: form.metaTitle.trim(), metaDescription: form.metaDescription.trim(),
      excerpt: form.excerpt.trim(), body: form.body, category: form.category.trim(), image: form.image, imageAlt: form.imageAlt.trim(),
      relatedService: form.relatedService, author: form.author.trim(), status,
    }
    if (form.publishedAt && form.publishedAt !== toLocalInput(original?.publishedAt)) body.publishedAt = new Date(form.publishedAt).toISOString()
    const result = await savePost(id, body)
    setBusy(false)
    if (!result.ok) return
    const post = result.data
    uploads.current.filter((u) => u.url !== post.image).forEach((u) => discardImage(u.link))
    uploads.current = []
    toast(status === 'published' ? 'Published' : id && original?.status === 'published' && status === 'draft' ? 'Moved back to drafts' : 'Saved')
    onSaved(post, status)
  }

  async function remove() {
    if (!window.confirm(`Delete “${form.title || 'this post'}”? This can’t be undone.`)) return
    setBusy(true)
    const result = await deletePost(id)
    setBusy(false)
    if (result.ok) onClose()
  }

  if (!loaded) return <p className="rounded-xl border border-line bg-white p-10 text-center text-muted">Loading…</p>
  const published = original?.status === 'published'
  const toolbar = [['bold', Bold, 'Bold'], ['heading', Heading2, 'Heading'], ['link', Link2, 'Link'], ['bullets', List, 'Bullet list']]

  return (
    <div className="space-y-4" data-testid="blog-editor">
      <button type="button" onClick={leave} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-accent"><ArrowLeft size={16} aria-hidden="true" /> All posts</button>

      <Card title={id ? 'Edit post' : 'New post'} action={original && <StatusTag status={original.status} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Title" value={form.title} maxLength={120} onChange={(e) => onTitle(e.target.value)} placeholder="e.g. What to do if your phone gets wet" />
          </div>
          <div className="sm:col-span-2">
            <Field label="Web address" value={form.slug} maxLength={80} onChange={(e) => { setSlugTouched(true); set({ slug: typedSlug(e.target.value) }) }} placeholder="made from the title" aria-describedby="slug-help" />
            <p id="slug-help" className="mt-1.5 text-xs text-muted">{SITE}{form.slug || '…'}</p>
            {slugChanged && everPublished && <p className="mt-1 text-xs font-semibold text-warning">The old address will send visitors to the new one.</p>}
          </div>
          <div>
            <Field label="Category" list="blog-categories" value={form.category} maxLength={40} onChange={(e) => set({ category: e.target.value })} placeholder="e.g. Battery" />
            <datalist id="blog-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <Select label="Related service page" value={form.relatedService} onChange={(relatedService) => set({ relatedService })} options={SERVICE_OPTIONS} />
          <div className="sm:col-span-2">
            <Field label="Short summary (shown on the blog list)" as="textarea" rows={2} value={form.excerpt} maxLength={300} onChange={(e) => set({ excerpt: e.target.value })} />
            <Counter value={form.excerpt} max={300} />
          </div>
        </div>
      </Card>

      <Card title="Article">
        <div role="toolbar" aria-label="Formatting" className="mb-2 flex flex-wrap gap-1.5">
          {toolbar.map(([kind, Icon, label]) => (
            <button key={kind} type="button" onClick={() => format(kind)} aria-label={label} title={label} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-field px-3 text-sm font-semibold text-body hover:border-accent hover:text-accent">
              <Icon size={16} aria-hidden="true" /> <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
          <Button variant="secondary" className="ml-auto" onClick={() => setPreviewing(true)}><Eye size={15} aria-hidden="true" /> Preview</Button>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <textarea ref={box} aria-label="Article (Markdown)" value={form.body} maxLength={60000} onChange={(e) => set({ body: e.target.value })} placeholder="Write here. Use the buttons above for bold text, headings, links and lists."
              className="min-h-[360px] w-full resize-y rounded-lg border border-field bg-white px-4 py-3 font-mono text-[14px] leading-relaxed text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent" />
            <p className="mt-1 text-xs text-muted">Markdown: **bold**, ## heading, [link](https://…), - list item.</p>
          </div>
          <div className="min-h-[360px] overflow-auto rounded-lg border border-line bg-page p-4 lg:max-h-[520px]" aria-label="Live preview" data-testid="live-preview">
            {shownHtml ? <BlogBody html={shownHtml} className="!text-[15px]" /> : <p className="text-sm text-muted">The article appears here as you type.</p>}
          </div>
        </div>
      </Card>

      <Card title="Picture">
        <div className="flex flex-wrap items-center gap-4">
          {form.image ? <img src={form.image} alt="" className="h-24 w-36 rounded-lg border border-line object-cover" /> : <div className="grid h-24 w-36 place-items-center rounded-lg border border-dashed border-field text-xs text-muted">No picture</div>}
          <label className={`cursor-pointer text-sm font-semibold text-accent hover:underline ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
            {uploading ? 'Uploading…' : form.image ? 'Change picture' : 'Upload a picture'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; pickImage(f) }} />
          </label>
          {form.image && <button type="button" onClick={removeImage} className="text-sm font-semibold text-muted hover:text-danger">Remove picture</button>}
        </div>
        <p className="mt-2 text-xs text-muted">Any JPEG, PNG or WebP photo. We make it smaller and save it as WebP.</p>
        {form.image && (
          <div className="mt-4">
            <Field label="Describe the picture (alt text)" value={form.imageAlt} maxLength={200} required onChange={(e) => set({ imageAlt: e.target.value })} placeholder="e.g. A phone drying in a bowl of rice" />
          </div>
        )}
      </Card>

      <Card title="For Google">
        <div className="grid gap-4">
          <div>
            <Field label="Meta title (optional)" value={form.metaTitle} maxLength={70} onChange={(e) => set({ metaTitle: e.target.value })} placeholder="Empty = the post title" />
            <Counter value={form.metaTitle} max={70} />
          </div>
          <div>
            <Field label="Meta description" as="textarea" rows={3} value={form.metaDescription} maxLength={160} onChange={(e) => set({ metaDescription: e.target.value })} placeholder="One or two sentences shown under the title in Google" />
            <Counter value={form.metaDescription} max={160} />
          </div>
        </div>
      </Card>

      <Card title="Publishing">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Author" value={form.author} maxLength={100} onChange={(e) => set({ author: e.target.value })} placeholder="Your name" />
          {(published || form.publishedAt) && <Field label="Published on" type="datetime-local" value={form.publishedAt} onChange={(e) => set({ publishedAt: e.target.value })} />}
        </div>
        {(problem || (!published && missingForPublish)) && <p className="mt-4 text-sm font-semibold text-danger" role="status">{problem || missingForPublish}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {published ? (
            <>
              <Button disabled={Boolean(problem || missingForPublish) || busy} onClick={() => save('published')}>Save changes</Button>
              <Button variant="secondary" disabled={Boolean(problem) || busy} onClick={() => save('draft')}>Unpublish</Button>
            </>
          ) : (
            <>
              <Button disabled={Boolean(problem || missingForPublish) || busy} onClick={() => save('published')}>Publish</Button>
              <Button variant="secondary" disabled={Boolean(problem) || busy} onClick={() => save('draft')}>Save draft</Button>
            </>
          )}
          <Button variant="tertiary" onClick={leave}>Cancel</Button>
          {id && <button type="button" onClick={remove} disabled={busy} className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-danger hover:bg-danger-tint"><Trash2 size={15} aria-hidden="true" /> Delete post</button>}
        </div>
      </Card>

      <Modal open={previewing} onClose={() => setPreviewing(false)} title="Preview" text="How the article will look on the website." width={820}>
        <ArticlePreview post={form} html={shownHtml} />
      </Modal>
    </div>
  )
}

function PostList({ onOpen }) {
  const posts = useBlogPosts()
  const [busyId, setBusyId] = useState('')
  const [preview, setPreview] = useState(null) // { post, html }

  async function toggle(post) {
    setBusyId(post.id)
    const result = await savePost(post.id, { status: post.status === 'published' ? 'draft' : 'published' })
    setBusyId('')
    if (result.ok) toast(result.data.status === 'published' ? 'Published' : 'Moved back to drafts')
  }
  async function remove(post) {
    if (!window.confirm(`Delete “${post.title}”? This can’t be undone.`)) return
    setBusyId(post.id)
    await deletePost(post.id)
    setBusyId('')
  }
  async function show(post) {
    const full = await loadPost(post.id).catch(() => null)
    if (full) setPreview({ post: full, html: full.bodyHtml })
  }

  return (
    <Card title="Posts" action={<Button onClick={() => onOpen('new')} className="!h-10 !px-4 !text-sm"><Plus size={14} aria-hidden="true" /> New post</Button>}>
      {!posts.length ? (
        <p className="rounded-xl border border-dashed border-field p-8 text-center text-sm text-muted">No posts yet. Click “New post” to write your first one.</p>
      ) : (
        <ul className="divide-y divide-line" data-testid="blog-list">
          {posts.map((post) => (
            <li key={post.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
              <div className="min-w-0 flex-1 basis-60">
                <p className="truncate font-semibold">{post.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  <StatusTag status={post.status} />
                  {post.category && <span>{post.category}</span>}
                  <span>/blog/{post.slug}</span>
                  <span>{post.status === 'published' ? `Published ${date(post.publishedAt)}` : `Edited ${date(post.updatedAt)}`}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => show(post)} className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-body hover:bg-page"><Eye size={15} aria-hidden="true" /> Preview</button>
                <button type="button" onClick={() => onOpen(post.id)} className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-accent hover:bg-tint"><Pencil size={15} aria-hidden="true" /> Edit</button>
                <button type="button" disabled={busyId === post.id} onClick={() => toggle(post)} className="inline-flex h-10 items-center rounded-lg border border-field px-3 text-sm font-semibold hover:border-accent hover:text-accent disabled:opacity-60">{post.status === 'published' ? 'Unpublish' : 'Publish'}</button>
                <button type="button" disabled={busyId === post.id} onClick={() => remove(post)} aria-label={`Delete ${post.title}`} className="grid size-10 place-items-center rounded-lg text-danger hover:bg-danger-tint"><Trash2 size={16} aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title="Preview" text="How the article will look on the website." width={820}>
        {preview && <ArticlePreview post={{ ...preview.post, image: preview.post.image }} html={preview.html} />}
      </Modal>
    </Card>
  )
}

// Admin → Blog: the list of posts, or the editor (the address says which: ?tab=blog&post=new or &post=<id>)
export default function Blog() {
  const [params, setParams] = useSearchParams()
  const editing = params.get('post')
  const open = (post, replace = false) => {
    const next = new URLSearchParams(params)
    if (post) next.set('post', post)
    else next.delete('post')
    setParams(next, { replace })
    window.scrollTo(0, 0)
  }
  if (!editing) return <PostList onOpen={open} />
  return <PostEditor key={editing} id={editing === 'new' ? null : editing} onClose={() => open(null)} onSaved={(post, status) => (status === 'draft' && editing === 'new' ? open(post.id, true) : open(null))} />
}
