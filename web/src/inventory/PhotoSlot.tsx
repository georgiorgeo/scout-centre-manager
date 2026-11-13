import { el } from '../el'

/**
 * Where an item's photo will go. Every item shows this frame for now; uploading
 * photos comes later, once we decide where the pictures are stored.
 */
export default function PhotoSlot({ large = false }: { large?: boolean }) {
  return (
    <figure className={large ? 'photo-slot large' : 'photo-slot'} aria-label={el.item.noPhoto}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 7h3l1.5-2h7L17 7h3v12H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </svg>
      {large && <figcaption>{el.item.noPhoto}</figcaption>}
    </figure>
  )
}
