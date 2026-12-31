import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { normalizePath } from './path.ts'

const NAVIGATE_EVENT = 'boardzero:navigate'

/** Calls back after every change of page. Returns how to stop. */
export function onNavigate(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener(NAVIGATE_EVENT, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(NAVIGATE_EVENT, onChange)
  }
}

export function usePath(): string {
  return useSyncExternalStore(onNavigate, () => normalizePath(window.location.pathname))
}

export function navigate(path: string): void {
  const { pathname, hash } = new URL(path, window.location.origin)
  if (normalizePath(window.location.pathname) === pathname && window.location.hash === hash) return
  window.history.pushState(null, '', path)
  window.scrollTo(0, 0)
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string
}

export function Link({ href, children, ...props }: LinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // Leave "open in new tab" and similar gestures to the browser.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(href)
  }
  return (
    <a href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  )
}
