'use client';

import React from 'react';
import toast, { Toaster } from 'react-hot-toast';

export function notifyError(message: string): void {
  toast.error(message);
}

export function ToastViewport() {
  return React.createElement(Toaster, { position: 'bottom-center' });
}
