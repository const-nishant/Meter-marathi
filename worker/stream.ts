// The text goes out as soon as it is ready, and the voice follows on a second line.
export function textThenVoice(text: object, voice: Promise<string | null>, also?: Promise<void>) {
  const line = (part: object) => new TextEncoder().encode(`${JSON.stringify(part)}\n`)
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(line(text))
      const [audio] = await Promise.all([voice, also])
      controller.enqueue(line({ voice: audio }))
      controller.close()
    },
  })
  return new Response(body, {
    // Held back or compressed on the way, the first line would wait for the second.
    headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store, no-transform' },
  })
}
