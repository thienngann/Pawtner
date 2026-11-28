import { useSyncExternalStore } from 'react'

const desktopViewport = window.matchMedia('(min-width: 1024px)')

function subscribe(onChange: () => void) {
  desktopViewport.addEventListener('change', onChange)
  return () => desktopViewport.removeEventListener('change', onChange)
}

export default function useDesktopViewport() {
  return useSyncExternalStore(subscribe, () => desktopViewport.matches)
}
