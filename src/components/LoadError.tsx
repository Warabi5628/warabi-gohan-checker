import './LoadError.css'

type Props = {
  title: string
  message: string
  onRetry: () => void
  // warn: 前回の内容で続行できる場合の軽い注意表示
  tone?: 'error' | 'warn'
}

export default function LoadError({ title, message, onRetry, tone = 'error' }: Props) {
  return (
    <div className={`load-error load-error--${tone}`} role="alert">
      <div className="load-error-text">
        <p className="load-error-title">{title}</p>
        <p className="load-error-detail">{message}</p>
      </div>
      <button type="button" className="load-error-btn" onClick={onRetry}>
        再読み込み
      </button>
    </div>
  )
}
