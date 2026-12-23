/** Un archivo para descargar que se va armando mientras se envía. */
export function descarga(
  partes: AsyncGenerator<Uint8Array<ArrayBuffer>>,
  nombre: string,
  tipo: string
) {
  const cuerpo = new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller) {
      const { value, done } = await partes.next()
      if (done) controller.close()
      else controller.enqueue(value)
    },
    // Si cancelan la descarga, lo que falta ya no se lee.
    async cancel() {
      await partes.return(undefined)
    },
  })
  return new Response(cuerpo, {
    headers: {
      "Content-Type": tipo,
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
    },
  })
}
