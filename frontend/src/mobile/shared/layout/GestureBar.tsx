export default function GestureBar({ className = "bg-white" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`mt-auto flex h-6 shrink-0 items-end justify-center pb-2 ${className}`}>
      <span className="h-[5px] w-[134px] max-w-[40%] rounded-pill bg-ink" />
    </div>
  )
}
