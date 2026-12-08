import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { PrismaClient } from './generated/prisma/client'
import { withAuditLog } from './audit-log'

type Adapter = NonNullable<ConstructorParameters<typeof PrismaClient>[0]['adapter']>

// Prisma 7 talks to PostgreSQL (Supabase / Postgres) through pg + @prisma/adapter-pg.
function createAdapter(): Adapter {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL
  if (!url) {
    // `next build` loads this module without a database. Fail on first use,
    // as Prisma did before, rather than on import.
    return {
      provider: 'postgres',
      adapterName: '@prisma/adapter-pg',
      connect: () => Promise.reject(new Error('DATABASE_URL is not set')),
    }
  }
  const isLocal = url.includes('localhost') || url.includes('127.0.0.1')
  const cleanUrl = isLocal
    ? url
    : url.replace(/([?&])sslmode=[^&]*/g, '$1').replace(/[?&]$/, '')
  const pool = new Pool({
    connectionString: cleanUrl,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    // Serverless: one connection per instance. A pool of 10 × many Vercel
    // instances exhausts Supabase. Use the transaction pooler (port 6543) in production.
    max: isLocal ? 5 : 1,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  })
  pool.on('error', (err) => {
    console.error('[prisma-pool] Unexpected error on idle client:', err.message)
  })
  return new PrismaPg(pool)
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Every write to a clinic table goes into the audit log (lib/audit-log.ts).
export const prisma =
  globalForPrisma.prisma ??
  withAuditLog(
    new PrismaClient({
      adapter: createAdapter(),
      log: ['error', 'warn'],
    })
  )

// One client per process, in production too: Next.js bundles this module into
// several server chunks (route handlers, pages, proxy.ts), and each copy would
// otherwise open its own pool of connection_limit connections.
globalForPrisma.prisma = prisma

export default prisma
