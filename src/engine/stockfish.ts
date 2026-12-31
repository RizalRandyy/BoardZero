import { EngineClient } from './engineClient.ts'

/** The version is part of the path, so the files can be cached forever. */
const ENGINE_PATH = `${import.meta.env.BASE_URL}engines/stockfish-19.0.2/stockfish-19-lite-single`

export const ENGINE_NAME = 'Stockfish 19 Lite'

/**
 * Downloads the WebAssembly file here instead of leaving it to the engine script, which swallows
 * download errors inside its worker. The script accepts the file's address after "#". Handing it
 * over as a typed blob also means the host's MIME type for .wasm does not matter.
 */
async function createWorker(): Promise<Worker> {
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') {
    throw new Error('This browser can’t run the engine, because it lacks WebAssembly.')
  }
  let binary: ArrayBuffer
  try {
    const response = await fetch(`${ENGINE_PATH}.wasm`)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    binary = await response.arrayBuffer()
  } catch (cause) {
    throw new Error('The engine file could not be downloaded. Check your connection.', { cause })
  }
  const url = URL.createObjectURL(new Blob([binary], { type: 'application/wasm' }))
  return new Worker(`${ENGINE_PATH}.js#${encodeURIComponent(url)}`)
}

export function startStockfish(onFailure: (reason: string) => void): EngineClient {
  return new EngineClient(createWorker, onFailure)
}
