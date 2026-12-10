import { LayoutDashboard } from 'lucide-react'
import { ADMIN_URL } from '../lib/adminSite'
import { cameFromAdmin } from '../lib/fromAdmin'

// Only for the owner who pressed "View website" in the admin panel: a way back to the dashboard
export default function AdminReturn() {
  if (!cameFromAdmin()) return null
  return (
    <a href={ADMIN_URL} aria-label="Back to the admin dashboard"
      className="fixed bottom-4 left-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(0,0,0,0.2)] hover:brightness-110">
      <LayoutDashboard size={18} aria-hidden="true" /> Dashboard
    </a>
  )
}
