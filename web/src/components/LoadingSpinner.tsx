// components/LoadingSpinner.tsx
interface LoadingSpinnerProps {
  loading: boolean
  size?: string // e.g "w-10 h-10", defaults to "w-14 h-14"
}

export default function LoadingSpinner({ loading, size = "w-14 h-14" }: LoadingSpinnerProps) {
  if (!loading) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
      <div className={`${size} rounded-full border-[3px] border-purple-500/20 border-t-purple-500 animate-spin`} />
    </div>
  )
}