import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from './Button.tsx'
import { EmptyState } from './EmptyState.tsx'

interface Props {
  children: ReactNode
}

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page failed to render', error, info.componentStack)
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <EmptyState
        title="This page couldn’t load"
        description="A file may have failed to download, or the page hit an error. Check your connection, then reload."
      >
        <Button variant="primary" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </EmptyState>
    )
  }
}
