'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createAutoSaveController,
  type AutoSaveController,
  type AutoSaveControllerOptions,
  type AutoSaveState,
} from './auto-save';

/**
 * Shared React hook wrapping `createAutoSaveController` with flush-on-unmount / pagehide,
 * debounce for text/number inputs (~800ms), immediate saves for chips/toggles/pickers,
 * and minimal inline status ("Saving...", "Saved", or error + Retry).
 */
export function useAutoSave(options: AutoSaveControllerOptions) {
  const optionsRef = useRef<AutoSaveControllerOptions>(options);
  optionsRef.current = options;

  const [saveState, setSaveState] = useState<AutoSaveState>({
    status: 'idle',
    errorMessage: '',
    isValidationError: false,
    canRetry: false,
    lastSavedAt: null,
  });

  const controllerRef = useRef<AutoSaveController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = createAutoSaveController({
      debounceMs: options.debounceMs ?? 800,
      getPayload: () => optionsRef.current.getPayload(),
      validate: (payload) =>
        optionsRef.current.validate
          ? optionsRef.current.validate(payload)
          : { validPayload: payload },
      saveFn: (payload, ctx) => optionsRef.current.saveFn(payload, ctx),
      onSuccess: (payload) => {
        if (optionsRef.current.onSuccess) optionsRef.current.onSuccess(payload);
      },
      onStateChange: (next) => {
        setSaveState(next);
        if (optionsRef.current.onStateChange) optionsRef.current.onStateChange(next);
      },
    });
  }

  const schedule = useCallback((delayMs?: number) => {
    controllerRef.current?.schedule(delayMs);
  }, []);

  const saveNow = useCallback(
    (runOpts?: { keepalive?: boolean; force?: boolean; payloadOverride?: Record<string, any> }) => {
      return controllerRef.current ? controllerRef.current.saveNow(runOpts) : Promise.resolve(false);
    },
    []
  );

  const flush = useCallback((flushOpts?: { keepalive?: boolean }) => {
    return controllerRef.current ? controllerRef.current.flush(flushOpts) : Promise.resolve(true);
  }, []);

  const retry = useCallback(() => {
    return controllerRef.current ? controllerRef.current.retry() : Promise.resolve(false);
  }, []);

  useEffect(() => {
    const onUnload = () => {
      controllerRef.current?.flush({ keepalive: true });
    };
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
      controllerRef.current?.flush({ keepalive: true });
    };
  }, []);

  return {
    saveState,
    schedule,
    saveNow,
    flush,
    retry,
    hasPending: () => controllerRef.current?.hasPending() ?? false,
  };
}

