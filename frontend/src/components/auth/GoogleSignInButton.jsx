import { useEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';

// Google only draws its button at a fixed pixel width (200-400), so a fixed number spills
// out of a narrow card on a phone. This measures the space the button really has.
export default function GoogleSignInButton({ onSuccess, onError, maxWidth = 380 }) {
  const holderRef = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return undefined;
    const measure = () => setWidth(Math.floor(holder.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(holder);
    return () => observer.disconnect();
  }, []);

  const fit = Math.max(200, Math.min(maxWidth, 400, width));

  return (
    <div ref={holderRef} className="w-full flex justify-center overflow-hidden">
      {width > 0 && (
        <GoogleLogin
          key={fit}
          onSuccess={onSuccess}
          onError={onError}
          theme="outline"
          size="large"
          text="continue_with"
          shape="rectangular"
          width={String(fit)}
        />
      )}
    </div>
  );
}
