import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  failed: boolean
}

/** Catches a crash while drawing a page, so the user sees a message and a way forward instead of a blank screen. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page crashed', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="alert alert-error" role="alert">
        <p style={{ margin: '0 0 10px' }}>Something went wrong while showing this page.</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => this.setState({ failed: false })}>
          Try again
        </button>{' '}
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </div>
    )
  }
}
