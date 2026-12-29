import type { Inputs, RouteId } from '../model'
import type { WorldRequest, WorldResult } from './worldWorker'

interface WorldReply extends Partial<WorldResult> {
  id: number
  error?: string
}

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, { resolve: (result: WorldResult) => void; reject: (error: Error) => void }>()

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./worldWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<WorldReply>) => {
      const job = pending.get(event.data.id)
      if (!job) return
      pending.delete(event.data.id)
      if (event.data.error || !event.data.positions || !event.data.route) {
        job.reject(new Error(event.data.error ?? 'World failed'))
        return
      }
      job.resolve(event.data as WorldResult)
    }
  }
  return worker
}

export function requestWorld(inputs: Inputs, route: RouteId, detail: 'full' | 'lite') {
  const id = ++seq
  return new Promise<WorldResult>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    const request: WorldRequest = { id, inputs, route, detail }
    getWorker().postMessage(request)
  })
}
