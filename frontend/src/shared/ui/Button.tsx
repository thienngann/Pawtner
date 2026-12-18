import type { ComponentPropsWithRef } from 'react'

type ButtonProps = ComponentPropsWithRef<'button'> & {
  size?: 'default' | 'large' | 'compact' | 'social' | 'icon'
  variant?: 'primary' | 'outline' | 'danger' | 'neutral' | 'socialOutline' | 'soft' | 'cancel'
}

const variants = {
  primary: 'bg-amber text-white shadow-sm shadow-amber/25 hover:brightness-[0.97]',
  outline: 'border border-auth-line bg-white text-ink shadow-xs hover:border-amber/60 hover:bg-auth-cream/40',
  danger: 'bg-booking-danger text-white shadow-sm shadow-booking-danger/25 hover:brightness-95',
  neutral: 'bg-auth-line/85 text-black hover:bg-auth-line',
  socialOutline: 'border border-auth-line bg-white text-cocoa hover:border-amber/60 hover:bg-auth-cream/40',
  soft: 'bg-auth-tab text-cocoa hover:bg-amber/20',
  cancel: 'border border-auth-line bg-post-cream !font-bold text-black hover:bg-auth-cream',
}

export default function Button({ size = 'default', variant = 'primary', type = 'button', className = size === 'icon' ? '' : 'w-full', ...props }: ButtonProps) {
  const sizes = {
    default: 'h-10 text-sm font-semibold lg:h-11 lg:text-base',
    large: 'h-10 text-sm font-bold leading-[22px] lg:h-11 lg:text-[15px]',
    compact: 'min-h-[36px] px-3 text-xs font-bold',
    social: 'h-8 px-2.5 text-sm font-semibold lg:h-9 lg:px-3 lg:text-[15px]',
    icon: 'size-8',
  }

  return (
    <button
      type={type}
      className={`flex shrink-0 items-center justify-center rounded-pill transition-all duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 disabled:active:scale-100 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${variants[variant]} ${sizes[size]} ${size === 'icon' ? '' : 'desktop-action'} ${className}`}
      {...props}
    />
  )
}
