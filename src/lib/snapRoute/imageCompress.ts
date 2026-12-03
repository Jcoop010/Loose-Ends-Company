export interface CompressedCaptureImage {
  dataUrl: string
  base64: string
  mimeType: 'image/jpeg'
  width: number
  height: number
  bytes: number
}

const MAX_WIDTH = 1600
const JPEG_QUALITY = 0.82

/**
 * Client-side image compression before upload (max width 1600px, JPEG quality 0.82)
 * so warehouse/field uploads remain fast on cellular connections.
 */
export async function compressCaptureImage(file: File): Promise<CompressedCaptureImage> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Unable to read capture file.'))
    reader.readAsDataURL(file)
  })

  if (!file.type.startsWith('image/')) {
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl
    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
      width: 0,
      height: 0,
      bytes: file.size,
    }
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Unable to decode captured image.'))
    image.src = dataUrl
  })

  const scale = img.naturalWidth > MAX_WIDTH ? MAX_WIDTH / img.naturalWidth : 1
  const width = Math.max(1, Math.round(img.naturalWidth * scale))
  const height = Math.max(1, Math.round(img.naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)

  const compressedUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
  const base64 = compressedUrl.split(',')[1] ?? ''
  const bytes = Math.round((base64.length * 3) / 4)

  return {
    dataUrl: compressedUrl,
    base64,
    mimeType: 'image/jpeg',
    width,
    height,
    bytes,
  }
}
