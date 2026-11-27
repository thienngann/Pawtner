export default function InitialAvatar({ initials, className }: { initials: string; className: string }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-semibold ${className}`}>
      {initials}
    </span>
  )
}
