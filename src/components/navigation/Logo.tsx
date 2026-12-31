/** A zero split between White and Black: a perfectly balanced evaluation, 0.00. */
export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg aria-hidden viewBox="0 0 32 32" className="size-8">
        <rect width="32" height="32" rx="7" fill="#3f9d6d" />
        <path d="M16 5.5c-5 0-8 4.4-8 10.5s3 10.5 8 10.5z" fill="#f6f8f3" />
        <path d="M16 5.5c5 0 8 4.4 8 10.5s-3 10.5-8 10.5z" fill="#121614" />
        <path d="M16 11.5c-1.7 0-2.6 1.9-2.6 4.5s.9 4.5 2.6 4.5z" fill="#121614" />
        <path d="M16 11.5c1.7 0 2.6 1.9 2.6 4.5s-.9 4.5-2.6 4.5z" fill="#f6f8f3" />
      </svg>
      <span className="text-lg font-bold tracking-tight">BoardZero</span>
    </span>
  )
}
