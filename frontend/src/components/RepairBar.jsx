import { LayoutGrid, PenLine } from 'lucide-react'
import TileBar from './ui/TileBar'
import { repairs } from '../data/repairs'

const TILES = [{ key: '', name: 'All services', Icon: LayoutGrid }, ...repairs, { key: 'other', name: 'Other problem', Icon: PenLine }]

// The repair tiles on the Services page. Choosing one changes the address (#screen, #other …)
// and the page shows that repair. active: the chosen key, '' for all.
export default function RepairBar({ active }) {
  return <TileBar tiles={TILES} active={active} label="Repair types" columns="xl:grid-cols-10" />
}
