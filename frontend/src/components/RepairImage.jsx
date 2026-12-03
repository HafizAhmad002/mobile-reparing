import { AudioLines, Mic } from 'lucide-react'

// A repair's photo; the microphone has no photo, so it gets a drawn tile
export default function RepairImage({ repair, className = '', zoom = true }) {
  return (
    <span className={`block overflow-hidden bg-tint ${className}`}>
      {repair.image ? (
        <img src={repair.image} alt="" loading="lazy" className={`size-full object-cover ${zoom ? 'transition duration-500 group-hover:scale-[1.04]' : ''}`} />
      ) : (
        <span className="flex size-full items-center justify-center gap-2 text-accent" aria-hidden="true">
          <Mic className="size-[30%] max-w-14" strokeWidth={1.75} />
          <AudioLines className="size-[30%] max-w-14" strokeWidth={1.75} />
        </span>
      )}
    </span>
  )
}
