import type { ComponentProps } from 'react'
import { isHealthAppointment } from '../../features/booking/shopBookingWorkflow'
import ShopBookingProfile from '../../mobile/shop/booking/ShopBookingProfile'
import styles from '../../mobile/shop/booking/ShopBookingDetails.module.css'

export default function OwnerPetRecord(props: ComponentProps<typeof ShopBookingProfile>) {
  return <div className={`${styles.scope} ${styles.desktopProfile}`}>
    <ShopBookingProfile {...props} item={{ ...props.item, medical: isHealthAppointment(props.item) }} editCareOnOpen showReadOnlyClose />
  </div>
}
