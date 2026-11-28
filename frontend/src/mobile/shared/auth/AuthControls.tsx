import type { ComponentPropsWithoutRef } from 'react'
import pawPrint from '../../../assets/paw-print.svg'
import Button from '../../../shared/ui/Button'

export function AuthBrand({ wordmarkOnly = false }: { wordmarkOnly?: boolean }) {
  if (wordmarkOnly) {
    return <span className="text-lg font-semibold leading-none">Pawtner</span>
  }

  return (
    <div className="auth-mobile-brand mt-[10.5px] flex items-center gap-2.5 pl-[11px] text-lg font-semibold leading-[normal]">
      <img src={pawPrint} width={35} height={35} alt="" />
      <span>Pawtner</span>
    </div>
  )
}

export function AuthButton({ className = 'w-full', ...props }: ComponentPropsWithoutRef<'button'>) {
  return <Button type="submit" size="large" className={className} {...props} />
}
