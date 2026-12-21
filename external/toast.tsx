'use client';

// Wrapper for react-hot-toast — the only place that package is
// imported. Services surface errors through notifyError; the layout
// mounts ToastViewport once.
import toast, { Toaster } from 'react-hot-toast';

export function notifyError(message: string): void {
  toast.error(message);
}

export function ToastViewport() {
  return <Toaster position="bottom-center" />;
}
