// Phone browsers cannot show a PDF inside a page; desktop browsers can.
export default function canEmbedPdf() {
  if (typeof navigator === 'undefined') return true;
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return false;
  return navigator.pdfViewerEnabled !== false;
}
