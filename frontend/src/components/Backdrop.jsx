// A photo behind a whole section, under a dark green shade that keeps white words readable.
// The parent needs the classes "on-photo on-dark". The photo is decoration, so it has no alt text.
export default function Backdrop({ name, eager = false }) {
  return (
    <>
      <img
        src={name.startsWith('/') ? name : `/images/photos/${name}.webp`}
        alt=""
        aria-hidden="true"
        fetchpriority={eager ? 'high' : undefined}
        loading={eager ? undefined : 'lazy'}
        className="photo-bg"
      />
      <span aria-hidden="true" className="photo-shade" />
    </>
  )
}
