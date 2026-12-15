import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { el } from '../el'
import { photoUrls, useThumbnail } from './photos'

interface Props {
  base: string
  photoId: string | null
  /** What the photo shows, for screen readers: the piece's description. */
  name?: string
  /** When given, an empty slot (or "change" in the large view) opens the camera or gallery. */
  onPick?: (file: File) => void
}

/** A piece's photo. Tapping a photo shows it large; an empty slot waits for one. */
export default function PhotoSlot({ base, photoId, name, onPick }: Props) {
  const thumb = useThumbnail(base, photoId)
  const [open, setOpen] = useState(false)

  if (photoId) {
    return (
      <>
        <button
          type="button"
          className="photo-slot filled"
          onClick={(e) => {
            // The photo may sit inside an item's link: show the photo, don't open the item.
            e.preventDefault()
            e.stopPropagation()
            setOpen(true)
          }}
          aria-label={el.photo.show(name)}
        >
          {thumb && <img src={thumb} alt="" />}
        </button>
        {open && <Viewer base={base} photoId={photoId} thumb={thumb} onPick={onPick} onClose={() => setOpen(false)} />}
      </>
    )
  }

  const frame = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h3l1.5-2h7L17 7h3v12H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  )
  if (!onPick) {
    return (
      <figure className="photo-slot" aria-label={el.item.noPhoto}>
        {frame}
      </figure>
    )
  }
  return (
    <label className="photo-slot pick" aria-label={el.photo.take(name)}>
      {frame}
      <FileInput onPick={onPick} />
    </label>
  )
}

function FileInput({ onPick }: { onPick: (file: File) => void }) {
  return (
    <input
      type="file"
      accept="image/*"
      hidden
      onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) onPick(file)
      }}
    />
  )
}

interface ViewerProps {
  base: string
  photoId: string
  thumb?: string
  onPick?: (file: File) => void
  onClose: () => void
}

function Viewer({ base, photoId, thumb, onPick, onClose }: ViewerProps) {
  // The full picture needs signal (or may still be waiting to upload); the thumbnail stands in.
  const [src, setSrc] = useState(photoUrls(base, photoId).full)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div
      className="photo-viewer"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }}
    >
      <img src={src} alt="" onError={() => thumb && src !== thumb && setSrc(thumb)} />
      <div className="photo-viewer-actions" onClick={(e) => e.stopPropagation()}>
        {onPick && (
          <label className="button">
            {el.photo.change}
            <FileInput
              onPick={(file) => {
                onClose()
                onPick(file)
              }}
            />
          </label>
        )}
        <button type="button" onClick={onClose}>
          {el.photo.close}
        </button>
      </div>
    </div>,
    document.body,
  )
}
