import { useId, type InputHTMLAttributes } from 'react'

export function TextField({ label, className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      <input
        id={id}
        className="h-10 w-full rounded-md border border-control bg-canvas px-3 text-base md:text-sm"
        {...props}
      />
    </div>
  )
}
