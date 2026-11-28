import { Navigate, useParams } from 'react-router-dom'
import { formatServicePrice, places } from '../../../features/places/mapPlaces'
import { AuthLayout } from '../../shared/layout/AuthLayout'
import { ShopInformationHeader } from '../../shop/profile/ShopInformationSections'

export default function PlaceShopProfile() {
  const { placeId } = useParams()
  const place = places.find(({ id }) => id === placeId)
  if (!place) return <Navigate to="/map" replace />

  return (
    <AuthLayout>
      <ShopInformationHeader title={place.name} backTo="/map" />
      <img src={place.photos[0]} alt="" className="h-40 w-full object-cover" />
      <div className="space-y-4 px-4 py-4 text-sm">
        <div className="space-y-1">
          <p className="text-muted">{place.description}</p>
          {place.address && <p>{place.address}</p>}
          {place.hours && <p>{place.hours}</p>}
          {place.phone && <a href={`tel:${place.phone}`} className="underline">{place.phone}</a>}
        </div>
        <section className="space-y-2 border-t border-auth-line pt-3">
          <h2 className="font-bold">Dịch vụ</h2>
          <ul className="space-y-3">
            {place.services.map((service) => (
              <li key={service.name} className="rounded-field border border-auth-line p-3">
                <p className="font-bold">{service.name}</p>
                <p className="text-muted">{service.description}</p>
                <p className="mt-1">{service.duration} · {formatServicePrice(service.price)}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AuthLayout>
  )
}
