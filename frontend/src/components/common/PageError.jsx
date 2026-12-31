import { AlertCircle, RotateCcw } from 'lucide-react';

// Shown when a page could not get its data. It never shows old or empty numbers instead.
export default function PageError({ title = "We couldn't load this page", message = 'Please check your internet connection and try again.', onRetry }) {
  return (
    <div role="alert" className="p-8 rounded-3xl bg-white border border-red-200 shadow-sm text-center space-y-4 max-w-md mx-auto my-12">
      <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
      <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
      <p className="text-xs font-semibold text-slate-500">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-[#3000E0] mx-auto cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
