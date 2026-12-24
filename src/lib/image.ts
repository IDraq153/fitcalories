export const MAX_SIDE = 1280
export const THUMB_SIDE = 240

export interface PreparedImage {
  base64: string
  mime: 'image/jpeg'
  miniatura: string
}

export function fit(width: number, height: number, max: number) {
  const k = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

function toJpeg(img: HTMLImageElement, max: number, quality: number): string {
  const { width, height } = fit(img.naturalWidth, img.naturalHeight, max)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo procesar la foto.')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

/** Comprime en el teléfono. Se usa <img> porque Safari y Chrome aplican la orientación EXIF al dibujarlo. */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => {
      throw new Error('No se pudo leer la foto. Prueba con otra.')
    })
    return {
      base64: toJpeg(img, MAX_SIDE, 0.8).split(',')[1],
      mime: 'image/jpeg',
      miniatura: toJpeg(img, THUMB_SIDE, 0.72),
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}
