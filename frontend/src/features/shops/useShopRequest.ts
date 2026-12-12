import { ownerShopPath, shopJson, type ReviewPage } from './shopManagementApi'
import { useCallback, useEffect, useState } from 'react'
import { getShops } from './shopApi'

type Result<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string }

export function useShopRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [request, setRequest] = useState<{ load: typeof load; result: Result<T> }>()
  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setRequest({ load, result: { status: 'ready', data } })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          const message = error instanceof Error && error.message === 'Không tìm thấy cửa hàng.'
            ? error.message
            : 'Không thể tải thông tin cửa hàng.'
          setRequest({ load, result: { status: 'error', message } })
        }
      },
    )
    return () => controller.abort()
  }, [load])
  return request?.load === load ? request.result : { status: 'loading' } as const
}

export function useShops() {
  return useShopRequest(getShops)
}

export function useOwnerReviewSummary(shopId?: string) {
  const load = useCallback((signal: AbortSignal) => shopId
    ? shopJson<ReviewPage>(ownerShopPath(shopId) + '/reviews?size=1', { signal })
    : Promise.resolve(undefined), [shopId])
  return useShopRequest(load)
}

