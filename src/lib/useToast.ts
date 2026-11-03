/**
 * Toast notification hook for AuraSmile OS
 * Using sonner library for accessible toast notifications
 * 
 * Usage:
 *   const toast = useToast();
 *   toast.success('Case sheet saved');
 *   toast.error('Failed to upload X-ray');
 */

import { toast as sonnerToast } from 'sonner';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  warning: (message: string) => void;
  promise: <T,>(
    promise: Promise<T>,
    messages: { loading: string; success: string; error: string }
  ) => void;
}

export function useToast(): Toast {
  return {
    success: (message: string) => {
      sonnerToast.success(message, {
        duration: 3000,
        position: 'bottom-right',
      });
    },
    error: (message: string) => {
      sonnerToast.error(message, {
        duration: 5000,
        position: 'bottom-right',
      });
    },
    info: (message: string) => {
      sonnerToast.info(message, {
        duration: 3000,
        position: 'bottom-right',
      });
    },
    warning: (message: string) => {
      sonnerToast.warning(message, {
        duration: 4000,
        position: 'bottom-right',
      });
    },
    promise: <T,>(
      promise: Promise<T>,
      messages: { loading: string; success: string; error: string }
    ) => {
      sonnerToast.promise(promise, {
        loading: messages.loading,
        success: messages.success,
        error: messages.error,
      });
    },
  };
}

/**
 * Standalone toast calls (without hook)
 */
export const toastSuccess = (message: string) =>
  sonnerToast.success(message, { duration: 3000, position: 'bottom-right' });

export const toastError = (message: string) =>
  sonnerToast.error(message, { duration: 5000, position: 'bottom-right' });

export const toastInfo = (message: string) =>
  sonnerToast.info(message, { duration: 3000, position: 'bottom-right' });

export const toastWarning = (message: string) =>
  sonnerToast.warning(message, { duration: 4000, position: 'bottom-right' });
