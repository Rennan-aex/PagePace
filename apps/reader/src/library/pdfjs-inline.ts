/**
 * Name of a worker in which PDF.js parses in the worker's own thread. WebView2 in the Windows
 * shell never starts a worker created by another worker (M5-T02, A-107): PDF.js would wait
 * for its own worker forever. The worker is already off the screen's thread.
 */
export const INLINE_PDFJS_WORKER = "pagepace-inline-pdfjs";
