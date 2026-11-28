import type { ComponentPropsWithRef } from 'react'

type ButtonProps = ComponentPropsWithRef<'button'> & {
  size?: 'default' | 'large' | 'compact' | 'social' | 'icon'
  variant?: 'primary' | 'outline' | 'danger' | 'neutral' | 'socialOutline' | 'soft' | 'cancel'
}

const variants = {
  primary: 'bg-amber text-white',
  outline: 'border border-auth-line bg-white text-ink',
  danger: 'bg-booking-danger text-white',
  neutral: 'bg-auth-line text-black',
  socialOutline: 'border border-auth-line text-cocoa',
  soft: 'bg-auth-tab text-cocoa',
  cancel: 'border border-auth-line bg-post-cream !font-bold text-black',
}

export default function Button({ size = 'default', variant = 'primary', type = 'button', className = size === 'icon' ? '' : 'w-full', ...props }: ButtonProps) {
  const sizes = {
    default: 'h-11 text-base font-semibold',
    large: 'h-11 text-[15px] font-bold leading-[22px]',
    compact: 'min-h-[34px] text-[11px] font-bold',
    social: 'h-9 px-3 text-[15px] font-semibold',
    icon: 'size-8',
  }

  return (
    <button
      type={type}
      className={`flex shrink-0 items-center justify-center rounded-pill focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber ${variants[variant]} ${sizes[size]} ${size === 'icon' ? '' : 'desktop-action'} ${className}`}
      {...props}
    />
  )
}
