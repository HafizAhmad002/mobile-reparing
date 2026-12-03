// A piece of server data that many components share. They all re-render when it changes.
import { useEffect, useSyncExternalStore } from 'react'

export function createResource(load, initial) {
  let data = initial
  let loaded = false
  let running = null
  let changes = 0 // a slow reload must not overwrite a newer change
  const listeners = new Set()
  const emit = () => listeners.forEach((fn) => fn())

  const set = (next) => {
    changes += 1
    data = typeof next === 'function' ? next(data) : next
    emit()
  }
  // Loads from the server. Throws if it fails; the old data stays on screen.
  const reload = () => {
    if (running) return running
    const startedAt = changes
    running = load()
      .then((fresh) => {
        if (startedAt === changes) { data = fresh; loaded = true; emit() }
      })
      .finally(() => { running = null })
    return running
  }
  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }

  return {
    get: () => data,
    set,
    reload,
    refresh: () => reload().catch(() => {}),
    reset: () => { loaded = false; set(initial) },
    use() {
      const value = useSyncExternalStore(subscribe, () => data)
      useEffect(() => { if (!loaded) reload().catch(() => {}) }, [])
      return value
    },
  }
}
