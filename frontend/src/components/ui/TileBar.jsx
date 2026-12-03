import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'

// The row of picture tiles used to pick a repair or a kind of accessory.
// tiles: [{ key, name, Icon }]. With onSelect they are buttons, otherwise links to #key.
export default function TileBar({ tiles, active, onSelect, label, columns }) {
  const bar = useRef(null)
  // On narrow screens the row scrolls sideways: keep the chosen tile in sight
  useEffect(() => {
    const nav = bar.current
    const tile = nav.querySelector('[aria-current]')
    if (tile) nav.scrollLeft += tile.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - tile.clientWidth) / 2
  }, [active])
  return (
    <nav ref={bar} aria-label={label} className={`flex snap-x gap-2.5 overflow-x-auto py-1 [scrollbar-width:thin] xl:grid xl:overflow-visible ${columns}`}>
      {tiles.map(({ key, name, Icon }) => {
        const on = key === active
        const props = {
          'aria-current': on ? 'true' : undefined,
          className: `flex w-[106px] shrink-0 snap-start flex-col items-center gap-2.5 rounded-xl border px-2 pb-3 pt-3.5 text-center text-[13px] font-bold leading-snug transition xl:w-auto ${on ? 'border-accent bg-accent text-white' : 'border-[#cbdac8] bg-tint/70 hover:-translate-y-0.5 hover:border-accent hover:bg-tint'}`,
          children: (
            <>
              <span className={`grid size-11 place-items-center rounded-lg ${on ? 'bg-white/15' : 'bg-white text-accent'}`}><Icon size={20} strokeWidth={2} aria-hidden="true" /></span>
              {name}
            </>
          ),
        }
        return onSelect
          ? <button key={name} type="button" onClick={() => onSelect(key)} {...props} />
          : <Link key={name} to={{ hash: key }} replace {...props} />
      })}
    </nav>
  )
}
