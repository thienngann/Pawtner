import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react'
import Button from '../../../shared/ui/Button'
import DialogHeader from '../../../shared/ui/DialogHeader'
import { EllipsisVertical, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import AppointmentPetAvatar from '../../../features/booking/AppointmentPetAvatar'
import { canStartAppointment, dateParts, endTime, formatMoney, getShopBookingActions, statusLabel, type BookingAction } from '../../../features/booking/shopBookingLogic'
import type { ShopAppointment } from '../../../features/booking/shopBookingData'
import { shopBookingChatPath } from '../../../features/booking/shopBookingChat'
import styles from './ShopBookingDetails.module.css'
import listStyles from './ShopBooking.module.css'

const statusClass: Record<ShopAppointment['status'], string> = {
  'Chờ xác nhận': listStyles.waiting,
  'Đã xác nhận': listStyles.confirmed,
  'Đã tiếp nhận': listStyles.confirmed,
  'Đang thực hiện': listStyles.inProgress,
  'Hoàn thành': listStyles.finished,
  'Đã trả thú cưng': listStyles.finished,
  'Đã hủy': listStyles.cancelled,
  'Không xác định': listStyles.cancelled,
  'Đã hết hạn': listStyles.cancelled,
  'Vắng mặt': listStyles.cancelled,
}

const assets = import.meta.glob('../../../assets/shop-booking/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export function BookingIcon({ name }: { name: string }) {
  return <img src={assets[`../../../assets/shop-booking/${name}.svg`]} alt="" className={styles.icon} />
}
export function BookingButton({ className = '', variant = 'primary', ...props }: ComponentProps<typeof Button>) {
  return <Button {...props} variant={variant} data-variant={variant} className={`${styles.button} ${className}`} />
}
export function StatusBadge({ status }: { status: ShopAppointment['status'] }) {
  return <span className={`${listStyles.badge} ${statusClass[status]}`}>{statusLabel(status)}</span>
}
export function AppointmentHeader({ item, actions }: { item: ShopAppointment; actions?: ReactNode }) {
  const { date, time } = dateParts(item)
  return <section className={styles.detailCard} aria-label="Thông tin lịch hẹn">
    <div className={styles.petIdentity}>
      <AppointmentPetAvatar photo={item.petAvatarUrl} name={item.pet} className={`${styles.petIcon} object-cover`}
        fallback={<span className={styles.petIcon}><BookingIcon name="pet" /></span>} />
      <div><h3>{item.pet}</h3><p>{[item.breed, item.sex, item.age, item.weight && `${item.weight} kg`].filter(Boolean).join(' · ') || 'Chưa có thông tin chi tiết'}</p></div>
    </div>
    <div className={styles.detailService}><strong>{item.service}</strong><span>{time} – {endTime(item)} · {date}</span></div>
    <div className={styles.detailActions}><StatusBadge status={item.status} />{actions}</div>
  </section>
}
export function AppointmentCustomer({ item }: { item: ShopAppointment }) {
  return <section className={styles.customerCard} aria-label="Chủ thú cưng">
    <div><h3>Chủ thú cưng</h3><p>{item.customer}</p>{item.phone && <a href={`tel:${item.phone.replaceAll(' ', '')}`}>{item.phone}</a>}</div>
    <Link to={shopBookingChatPath(item)} className={styles.messageButton} aria-label={`Nhắn khách ${item.customer}`}><MessageCircle size={16} aria-hidden="true" />Nhắn khách</Link>
  </section>
}
export function BookingModal({ title, subtitle, onClose, children, footer, drawer = false, wide = false }: {
  title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; drawer?: boolean; wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}
    className={`${styles.modal} ${drawer ? styles.drawer : ''} ${wide ? styles.wide : ''}`}>
    <div className={styles.modalHeading}>
      <DialogHeader title={title} titleId={titleId} onClose={onClose} autoFocus titleSizeClass={drawer ? 'text-xl' : 'text-2xl'} />
      {subtitle && <p>{subtitle}</p>}
    </div>
    <div className={styles.modalBody}>{children}</div>
    {footer && <footer className={styles.modalFooter}>{footer}</footer>}
  </dialog>
}
export function AppointmentSummary({ item, compact = false }: { item: ShopAppointment; compact?: boolean }) {
  const { date, time } = dateParts(item)
  return <section className={`${styles.summary} ${compact ? styles.compactSummary : ''}`}>
    {compact && <BookingIcon name="pet" />}
    <div>
      <h3>{item.pet} {compact && `· ${item.customer}`} · #{item.reference ?? item.id}</h3>
      {!compact && <p>{item.customer}{item.phone && ` · ${item.phone}`}</p>}
      {!compact && <strong>{item.service} · {item.duration ?? 60} phút · {formatMoney(item.price)}</strong>}
      <p>{compact && 'Lịch hiện tại: '}{date} · {time} – {endTime(item)}</p>
    </div>
    {compact && <StatusBadge status={item.status} />}
  </section>
}
export function Notice({ title, children, tone = 'soft' }: { title?: string; children: ReactNode; tone?: 'soft' | 'danger' | 'success' | 'neutral' }) {
  return <div className={`${styles.notice} ${styles[tone]}`}>{title && <strong>{title}</strong>}<div>{children}</div></div>
}
export type { BookingAction } from '../../../features/booking/shopBookingLogic'
export function AppointmentActions({ item, onAction, onMenu, menuOpen }: { item: ShopAppointment; onAction: (action: BookingAction) => void; onMenu: () => void; menuOpen: boolean }) {
  const { primary } = getShopBookingActions(item.status)
  const reference = item.reference ?? item.id
  return <div className={listStyles.appointmentActions}>
    {primary && <button type="button" className={listStyles.quickAction} data-action={primary.type} disabled={primary.type === 'start' && !canStartAppointment(item)} aria-label={`${primary.label} lịch của ${item.pet} #${reference}`} onClick={() => onAction(primary.type)}>{primary.label}</button>}
    <button type="button" className={listStyles.moreActions} aria-label={`Tùy chọn lịch của ${item.pet} #${reference}`} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={onMenu}><EllipsisVertical size={18} aria-hidden="true" /></button>
  </div>
}
