import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import useDocumentTitle from '../hooks/useDocumentTitle'
import PostArticle from '../components/PostArticle'
import { DEFAULT_SITE } from '../lib/servicePageSeo'
import { usePublishedPost, usePublishedPosts } from '../lib/blog'
import NotFound from './NotFound'

const SITE = (import.meta.env.VITE_SITE_URL || DEFAULT_SITE).replace(/\/$/, '')

function Article({ slug }) {
  const navigate = useNavigate()
  const { status, post } = usePublishedPost(slug)
  const { posts } = usePublishedPosts()
  // An old address of a post that was given a new one: the server answered with the post, so show its new address
  useEffect(() => {
    if (post && post.slug !== slug) navigate(`/blog/${post.slug}`, { replace: true })
  }, [post, slug, navigate])

  // The title is the "Meta title" if the owner wrote one. The address is always the website's own, never the one this page was opened on.
  const title = post ? (post.metaTitle || `${post.title} — FixZeno`) : status === 'missing' ? 'Article not found' : 'Repair Tips — FixZeno Manchester'
  useDocumentTitle(title, post?.metaDescription, post ? { address: `${SITE}/blog/${post.slug}` } : { hidden: status === 'missing' })

  if (status === 'missing') return <NotFound />
  if (status !== 'ready') {
    return (
      <div className="mx-auto max-w-[760px] px-6 py-16 text-center">
        <p role="status" className="text-muted">{status === 'error' ? 'We can’t load this article right now. Please try again in a moment.' : 'Loading…'}</p>
      </div>
    )
  }
  return <PostArticle post={post} more={posts.filter((p) => p.slug !== post.slug).slice(0, 2)} />
}

export default function BlogPost() {
  const { slug } = useParams()
  return <Article key={slug} slug={slug} />
}
