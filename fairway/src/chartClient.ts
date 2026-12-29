import type { ChartRequest, ChartResult } from './chartWorker'

interface ChartReply extends ChartResult {
  error?: string
}

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, (result: ChartResult) => void>()

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./chartWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<ChartReply>) => {
      const resolve = pending.get(event.data.id)
      if (!resolve) return
      pending.delete(event.data.id)
      if (!event.data.error) resolve(event.data)
    }
  }
  return worker
}

export function requestChart(request: Omit<ChartRequest, 'id'>) {
  const id = ++seq
  return new Promise<ChartResult>((resolve) => {
    pending.set(id, resolve)
    getWorker().postMessage({ ...request, id })
  })
}
