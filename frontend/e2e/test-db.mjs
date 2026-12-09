// A throw-away MongoDB for testing, on this computer only. Everything in it is gone when it stops.
// Used by the browser tests and (with TEST_MONGODB_URL) by the server tests.
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { MongoMemoryReplSet } from 'mongodb-memory-server'

// If a mongod.exe was put here by hand, use it instead of downloading one (the Windows download is very large)
const local = fileURLToPath(new URL('../node_modules/.cache/mongod/mongod.exe', import.meta.url))
if (existsSync(local)) process.env.MONGOMS_SYSTEM_BINARY ||= local

const port = Number(process.env.TEST_DB_PORT || 27117)
// One folder, emptied at each start. Folders in the system's temp directory pile up (about 200 MB a
// run) because Windows stops the tests without letting them tidy away.
const dbPath = fileURLToPath(new URL(`../node_modules/.cache/test-db-${port}`, import.meta.url))
rmSync(dbPath, { recursive: true, force: true })
mkdirSync(dbPath, { recursive: true })
const set = await MongoMemoryReplSet.create({
  replSet: { count: 1, storageEngine: 'wiredTiger' }, // a replica set, so transactions work
  instanceOpts: [{ port, ip: '127.0.0.1', dbPath }],
})
console.log(`test database ready: mongodb://127.0.0.1:${port}/?directConnection=true`)
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => set.stop().then(() => process.exit(0)))
setInterval(() => {}, 60000)
