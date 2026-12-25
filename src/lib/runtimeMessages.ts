// Runtime message payloads arrive untyped from any extension context. Read
// them as a plain record so callers validate fields instead of casting.
export function readRuntimeMessage(input: unknown): Record<string, unknown> {
  return input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
}
