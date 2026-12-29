import { useEffect, useRef, useState } from 'react';
import LoadingSpinner from './LoadingSpinner';

// Phone browsers (Android Chrome, in particular) cannot show a PDF inside a page, so the
// preview was just a dark box with an "Open" button. This draws each page as an image instead.
export default function PdfPagesViewer({ url, title }) {
  const hostRef = useRef(null);
  const [state, setState] = useState({ url: '', status: 'loading' });
  const status = state.url === url ? state.status : 'loading';

  useEffect(() => {
    let cancelled = false;
    let doc = null;
    const host = hostRef.current;
    if (!host || !url) return undefined;
    host.replaceChildren();

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        doc = await pdfjs.getDocument({ url }).promise;
        const width = host.clientWidth || 340;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        for (let n = 1; n <= doc.numPages; n += 1) {
          const page = await doc.getPage(n);
          if (cancelled) return;
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: (width / base.width) * ratio });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.style.cssText = 'width:100%;height:auto;display:block;border-bottom:1px solid #e2e8f0';
          host.appendChild(canvas);
          await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
          if (n === 1) setState({ url, status: 'ready' });
        }
      } catch {
        if (!cancelled) setState({ url, status: 'failed' });
      }
    })();

    return () => {
      cancelled = true;
      if (doc) doc.destroy();
    };
  }, [url]);

  return (
    <div className="w-full bg-white">
      {status === 'loading' && (
        <div className="flex items-center justify-center py-16"><LoadingSpinner className="h-7 w-7" /></div>
      )}
      {status === 'failed' && (
        <div className="p-8 text-center space-y-3">
          <p className="text-xs text-slate-600 font-semibold">We could not show the preview here.</p>
          <a href={url} target="_blank" rel="noopener noreferrer"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#3B00FF] text-white text-xs font-black">
            Open PDF Document
          </a>
        </div>
      )}
      <div ref={hostRef} role="img" aria-label={title || 'Resume preview'} className={status === 'failed' ? 'hidden' : ''} />
    </div>
  );
}
