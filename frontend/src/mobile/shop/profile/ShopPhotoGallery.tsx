import { ImagePlus, Lightbulb } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import Button from '../../../shared/ui/Button'
import { loadShopPhotos, maxFileSize, maxPhotos, samplePhotos } from '../../../features/profile/shop/shopPhotos'
import type { ShopPhoto } from '../../../features/profile/shop/shopPhotos'

function GalleryPhoto({ photo, className }: { photo: string | File; className: string }) {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (typeof photo === 'string' || !image.current) return
    const url = URL.createObjectURL(photo)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [photo])

  return <img ref={image} src={typeof photo === 'string' ? photo : undefined} alt="" className={className} />
}

export default function ShopPhotoGallery({ readOnly = false, galleryKey = 'petlovers' }: { readOnly?: boolean; galleryKey?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [photos, setPhotos] = useState(() => galleryKey === 'petlovers' ? samplePhotos : [])
  const [preview, setPreview] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const selected = photos.find(({ id }) => id === preview) ?? photos[0]

  useEffect(() => {
    let active = true
    loadShopPhotos(galleryKey).then((items) => { if (active) setPhotos(items) }).catch(() => {
      if (active) setMessage('Không thể tải ảnh đã lưu trên thiết bị.')
    })
    return () => { active = false }
  }, [galleryKey])

  async function updateGallery(update: (photos: ShopPhoto[]) => ShopPhoto[], nextPreview: string | undefined, success: string) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const next = await loadShopPhotos(galleryKey, update)
      setPhotos(next)
      setPreview(nextPreview)
      setMessage(success)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể lưu ảnh.')
    } finally {
      setBusy(false)
    }
  }

  function upload(files: File[]) {
    if (!files.length) return
    if (files.some(({ type, size }) => !['image/jpeg', 'image/png'].includes(type) || size === 0 || size > maxFileSize)) {
      setMessage('Chọn ảnh JPG hoặc PNG, tối đa 5 MB mỗi ảnh.')
      return
    }
    const added = files.map((source) => ({ id: crypto.randomUUID(), source }))
    void updateGallery((items) => [...items, ...added], added[0].id, 'Đã thêm ảnh.')
  }

  return (
    <>
      <section className="space-y-4 rounded-hero border border-auth-line p-4 text-[#302b23]">
        <div className="space-y-2">
          <h2 className="text-lg font-bold">Hình ảnh minh họa</h2>
          {!readOnly && <p className="text-xs leading-[17px] text-settings-copy">Hình ảnh rõ nét giúp khách hàng yên tâm lựa chọn.</p>}
        </div>
        {selected ? <GalleryPhoto photo={selected.source} className="aspect-[9/4] w-full rounded-xl object-cover" /> : <p className="text-sm text-settings-copy">Chưa có ảnh.</p>}
        {!readOnly && (
          <>
            <input ref={input} type="file" accept="image/jpeg,image/png" multiple hidden onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? [])
              event.currentTarget.value = ''
              void upload(files)
            }} />
            {selected && (
              <div className="flex flex-wrap justify-end gap-2">
                {selected.id !== photos[0]?.id && <Button size="social" variant="outline" disabled={busy} className="!text-xs" onClick={() => {
                  void updateGallery((items) => {
                    const photo = items.find(({ id }) => id === selected.id)
                    return photo ? [photo, ...items.filter(({ id }) => id !== selected.id)] : items
                  }, selected.id, 'Đã đặt ảnh bìa.')
                }}>Đặt làm ảnh bìa</Button>}
                <Button size="social" variant="outline" disabled={busy} className="!text-xs !text-booking-danger" onClick={() => {
                  void updateGallery((items) => items.filter(({ id }) => id !== selected.id), undefined, 'Đã xóa ảnh.')
                }}>Xóa ảnh</Button>
              </div>
            )}
            <button type="button" disabled={busy} onClick={() => input.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
              event.preventDefault()
              void upload(Array.from(event.dataTransfer.files))
            }} className="flex w-full items-center gap-4 rounded-field border border-dashed border-auth-line p-4 text-left text-xs focus-visible:outline-amber">
              <ImagePlus size={24} className="shrink-0 text-booking-accent" aria-hidden="true" />
              <span className="space-y-1.5">
                <strong className="block">Kéo thả ảnh hoặc nhấn để tải lên</strong>
                <span className="block leading-[17px] text-settings-copy">JPG, PNG · Tối đa 5 MB · Khuyến nghị 1200 × 800 px</span>
              </span>
            </button>
          </>
        )}
        {message && <p role="status" className="text-xs text-settings-copy">{message}</p>}
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-sm font-bold">Ảnh Không gian/Spa</h3>
          <span className="text-xs text-settings-copy">{photos.length}{readOnly ? '' : ` / ${maxPhotos}`} ảnh</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {photos.map(({ id, source }, index) => (
            <button key={id} type="button" aria-label={index === 0 ? 'Xem ảnh bìa' : `Xem ảnh ${index + 1}`} aria-pressed={id === selected?.id} onClick={() => setPreview(id)} className="overflow-hidden rounded-lg focus-visible:outline-amber aria-pressed:ring-2 aria-pressed:ring-amber">
              <GalleryPhoto photo={source} className="aspect-[6/5] w-full object-cover" />
            </button>
          ))}
        </div>
        {!readOnly && <p className="text-xs leading-[17px] text-settings-copy">Ảnh đầu tiên là ảnh bìa. Ưu tiên hình ảnh thực tế, không chèn thông tin liên hệ.</p>}
      </section>
      {!readOnly && <aside className="flex items-center gap-3 rounded-hero border border-auth-line p-4 text-[#302b23]">
        <Lightbulb size={21} className="shrink-0 text-booking-accent" aria-hidden="true" />
        <div className="space-y-2">
          <h2 className="text-[13px] font-bold">Một không gian đáng tin, một khởi đầu an tâm</h2>
          <p className="text-xs leading-[17px] text-settings-copy">Bổ sung ảnh khu vực tắm, cắt tỉa và chờ đón để khách hàng hình dung trải nghiệm của bé.</p>
        </div>
      </aside>}
    </>
  )
}
