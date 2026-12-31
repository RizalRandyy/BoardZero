import type { ReactNode } from 'react'

export function SettingRow({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-medium">{title}</p>
        {hint && <p className="text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  )
}
