import { Component, type ErrorInfo, type ReactNode } from 'react'

type AppErrorBoundaryProps = {
  children: ReactNode
}

type AppErrorBoundaryState = {
  hasError: boolean
}

export default class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[EVEE] UI render failed.', error.message, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-error-boundary" role="alert">
          <span className="eyebrow">TEMPORARY ERROR</span>
          <h1>This page could not be displayed.</h1>
          <p>Refresh the page to try again. If the problem continues, contact the EVEE team.</p>
          <button className="button" type="button" onClick={() => window.location.reload()}>Refresh page</button>
        </main>
      )
    }

    return this.props.children
  }
}
