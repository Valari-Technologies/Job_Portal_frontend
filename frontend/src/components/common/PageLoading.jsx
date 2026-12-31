import LoadingSpinner from './LoadingSpinner';

// Shown while a page waits for its first answer from the server.
export default function PageLoading({ label = 'Loading...' }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <LoadingSpinner className="h-8 w-8" />
      <span className="text-xs font-bold text-slate-500">{label}</span>
    </div>
  );
}
