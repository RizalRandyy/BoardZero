import type { ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  description: string
  children?: ReactNode
}

export function EmptyState({ title, description, children }: EmptyStateProps) {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-10 md:px-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 mb-5 max-w-prose text-base text-muted">{description}</p>
      {children}
    </section>
  )
}
