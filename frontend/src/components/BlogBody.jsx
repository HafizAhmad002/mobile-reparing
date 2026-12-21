// The text of a blog post. `html` comes from the server, which has already cleaned it
// (only headings, paragraphs, lists, bold, links and quotes get through), so it is safe to show as it is.
// The same styling is used in the admin preview and on the public post.
const STYLE = [
  'space-y-5 text-[17px] leading-[1.75] text-body',
  '[&_h2]:mt-9 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:tracking-[-0.02em] [&_h2]:text-ink',
  '[&_h3]:mt-7 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:leading-snug [&_h3]:tracking-[-0.02em] [&_h3]:text-ink',
  '[&_h4]:mt-6 [&_h4]:text-lg [&_h4]:font-bold [&_h4]:text-ink',
  '[&_a]:font-semibold [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-4',
  '[&_strong]:font-bold [&_strong]:text-ink',
  '[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mt-1.5',
  '[&_blockquote]:border-l-4 [&_blockquote]:border-sky [&_blockquote]:pl-4 [&_blockquote]:italic',
  '[&_hr]:border-line',
].join(' ')

export default function BlogBody({ html, className = '' }) {
  return <div className={`${STYLE} ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
}
