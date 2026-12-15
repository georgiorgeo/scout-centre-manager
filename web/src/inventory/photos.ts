// Photos of inventory pieces. The phone shrinks each picture before it is stored, so an
// upload is a few hundred kilobytes even on slow signal. The thumbnail is kept on the
// device at once; the upload waits in the same queue as every other change.

import { useEffect, useState } from 'react'
import { newId } from '../api'
import { change, saveThumbnail, thumbnail } from '../offline'

const FULL_SIDE = 1600
const THUMB_SIDE = 320

export const photoUrls = (base: string, id: string) => ({
  full: `${base}/inventory/photos/${id}`,
  thumbnail: `${base}/inventory/photos/${id}/thumbnail`,
})

async function shrink(bitmap: ImageBitmap, longest: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', quality),
  )
}

function base64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/** Shrinks a picture from the camera or gallery, keeps its thumbnail and queues the upload. Returns the photo id. */
export async function addPhoto(base: string, file: File): Promise<string> {
  // Phones store pictures sideways with a turn flag; this applies the turn.
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const [full, thumb] = await Promise.all([shrink(bitmap, FULL_SIDE, 0.8), shrink(bitmap, THUMB_SIDE, 0.7)])
  bitmap.close()
  const id = newId()
  await saveThumbnail(id, thumb)
  await change('PUT', photoUrls(base, id).full, { fullImage: await base64(full), thumbnail: await base64(thumb) }, [])
  return id
}

/** An address to show the photo's thumbnail from, working without signal once seen. */
export function useThumbnail(base: string, id: string | null): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!id) return setUrl(undefined)
    let current = true
    let made: string | undefined
    void thumbnail(id, photoUrls(base, id).thumbnail).then((blob) => {
      if (!current || !blob) return
      made = URL.createObjectURL(blob)
      setUrl(made)
    })
    return () => {
      current = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [base, id])
  return url
}
