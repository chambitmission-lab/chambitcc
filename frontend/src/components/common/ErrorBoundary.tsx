// Error Boundary 컴포넌트
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { reportClientError } from '../../utils/clientErrorReporter'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error?: Error
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo)
    // 성도는 이 화면을 봐도 알려주지 않는다 — 앱이 대신 '화면 건강'으로 보낸다
    reportClientError('render', error, errorInfo.componentStack?.slice(0, 1500) ?? null)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div className="error-boundary">
          <div className="error-content">
            <h2>문제가 발생했습니다</h2>
            <p>페이지를 새로고침해주세요</p>
            <button onClick={() => window.location.reload()}>
              새로고침
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
