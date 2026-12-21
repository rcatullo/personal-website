'use client';

import toast, { Toaster } from 'react-hot-toast';

export function notifyError(message: string): void {
  toast.error(message);
}

export function ToastViewport() {
  return <Toaster position="bottom-center" />;
}
