// A line drawing of the Manchester skyline, above the home page heading
export default function Skyline({ className = '' }) {
  return (
    <svg viewBox="0 0 320 52" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M2 50h316" />
      <path d="M22 50V30h18v20M27 36h8M27 43h8" />
      <path d="M52 50V22l11-10 11 10v28M63 12V5" />
      <path d="M88 50V14h9V6h13v44M92 22h14M92 30h14M92 38h14" />
      <path d="M126 50V34a16 16 0 0 1 32 0v16M142 18v-7" />
      <path d="M172 50V20h6v-6h4V4l4 10h4v6h6v30M183 30a3 3 0 1 0 .1 0" />
      <path d="M212 50V28l20-6v28M219 34v10M226 32v12" />
      <path d="M248 50c4-16 18-26 30-26s26 10 30 26M262 50c2-9 8-14 16-14s14 5 16 14" />
    </svg>
  )
}
