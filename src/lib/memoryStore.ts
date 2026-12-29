import type { Store } from '../../api/relay'

// In-memory stand-in for Redis with the few commands the relay uses.
export function memoryStore(): Store & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>()
  return {
    data,
    async get<T>(k: string) { return (data.get(k) as T) ?? null },
    async set(k, v, o) { if (o.nx && data.has(k)) return null; data.set(k, v); return 'OK' },
    async expire() { return 1 },
    async rpush(k, v) { const l = (data.get(k) as unknown[]) ?? []; l.push(v); data.set(k, l); return l.length },
    async lrange<T>(k: string, a: number, b: number) { return (((data.get(k) as T[]) ?? []).slice(a, b + 1)) },
    async ltrim(k, a) { data.set(k, ((data.get(k) as unknown[]) ?? []).slice(a)); return 'OK' },
    async del(...ks) { ks.forEach((k) => data.delete(k)); return ks.length },
  }
}
