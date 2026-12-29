// A round loading spinner: a pale full ring with a darker arc that turns, so it still
// looks like a complete circle on screens where the animation is paused.
export default function LoadingSpinner({ className = 'h-6 w-6' }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block shrink-0 rounded-full border-[3px] border-indigo-200 border-t-[#3B00FF] animate-spin ${className}`}
    />
  );
}
