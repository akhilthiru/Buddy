export type AutoSaveStatusKind = 'idle' | 'saving' | 'saved' | 'error';

export interface AutoSaveState {
  status: AutoSaveStatusKind;
  errorMessage: string;
  isValidationError: boolean;
  canRetry: boolean;
  lastSavedAt: number | null;
}

export interface AutoSaveControllerOptions {
  debounceMs?: number;
  getPayload: () => Record<string, any> | null;
  validate?: (payload: Record<string, any>) => {
    validPayload: Record<string, any> | null;
    errorMessage?: string;
    hasInvalidFields?: boolean;
  };
  saveFn: (
    payload: Record<string, any>,
    context: { signal?: AbortSignal; keepalive?: boolean }
  ) => Promise<void>;
  onStateChange?: (state: AutoSaveState) => void;
  onSuccess?: (payload: Record<string, any>) => void;
}

export interface AutoSaveController {
  schedule: (delayMs?: number) => void;
  saveNow: (options?: {
    keepalive?: boolean;
    force?: boolean;
    payloadOverride?: Record<string, any>;
    skipValidate?: boolean;
    partialErrorOverride?: string;
  }) => Promise<boolean>;
  flush: (options?: { keepalive?: boolean }) => Promise<boolean>;
  retry: () => Promise<boolean>;
  cancel: () => void;
  getState: () => AutoSaveState;
  hasPending: () => boolean;
}

/**
 * Shared debounced/immediate auto-save controller with AbortController request cancellation,
 * stale-response protection, inline validation partitioning, flush-on-blur/unload, and retry state.
 *
 * Kept free of inline TypeScript assertions inside the body so `.toString()` can be embedded
 * directly in the browser client bundle as a single source of truth alongside `profile-progress.ts`.
 */
export function createAutoSaveController(options: AutoSaveControllerOptions): AutoSaveController {
  const opts = options || ({} as any);
  const debounceMs = typeof opts.debounceMs === 'number' && opts.debounceMs >= 0 ? opts.debounceMs : 800;

  let timerId: any = null;
  let pendingTrigger = false;
  let activeAbortController: AbortController | null = null;
  let requestSeq = 0;
  let lastSavedJson: string | null = null;
  let lastFailedPayload: Record<string, any> | null = null;
  let lastFailedPartialError = '';

  let state: AutoSaveState = {
    status: 'idle',
    errorMessage: '',
    isValidationError: false,
    canRetry: false,
    lastSavedAt: null,
  };

  function emitState(next: Partial<AutoSaveState>) {
    state = {
      status: next.status !== undefined ? next.status : state.status,
      errorMessage: next.errorMessage !== undefined ? next.errorMessage : state.errorMessage,
      isValidationError: next.isValidationError !== undefined ? next.isValidationError : state.isValidationError,
      canRetry: next.canRetry !== undefined ? next.canRetry : state.canRetry,
      lastSavedAt: next.lastSavedAt !== undefined ? next.lastSavedAt : state.lastSavedAt,
    };
    if (typeof opts.onStateChange === 'function') {
      opts.onStateChange({ ...state });
    }
  }

  function clearDebounceTimer() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  }

  function abortInFlight() {
    if (activeAbortController) {
      try {
        activeAbortController.abort();
      } catch {}
      activeAbortController = null;
    }
  }

  function safeJson(obj: unknown): string {
    try {
      return JSON.stringify(obj);
    } catch {
      return '';
    }
  }

  async function saveNow(runOpts?: {
    keepalive?: boolean;
    force?: boolean;
    payloadOverride?: Record<string, any>;
    skipValidate?: boolean;
    partialErrorOverride?: string;
  }): Promise<boolean> {
    const rOpts = runOpts || {};
    clearDebounceTimer();
    pendingTrigger = false;

    const rawPayload = rOpts.payloadOverride !== undefined
      ? rOpts.payloadOverride
      : (typeof opts.getPayload === 'function' ? opts.getPayload() : null);

    if (!rawPayload || typeof rawPayload !== 'object') {
      return false;
    }

    let payloadToSend: Record<string, any> | null = rawPayload;
    let partialValidationError = rOpts.partialErrorOverride ? String(rOpts.partialErrorOverride) : '';

    if (!rOpts.skipValidate && typeof opts.validate === 'function') {
      const check = opts.validate(rawPayload);
      if (check) {
        payloadToSend = check.validPayload || null;
        if (check.errorMessage) {
          partialValidationError = check.errorMessage;
        }
      }
    }

    const hasValidKeys = payloadToSend && Object.keys(payloadToSend).length > 0;

    if (!hasValidKeys) {
      if (partialValidationError) {
        abortInFlight();
        requestSeq++;
        lastFailedPayload = null;
        lastFailedPartialError = '';
        emitState({
          status: 'error',
          errorMessage: partialValidationError,
          isValidationError: true,
          canRetry: false,
        });
      }
      return false;
    }

    const nextJson = safeJson(payloadToSend);
    if (!rOpts.force && state.status !== 'error' && lastSavedJson !== null && nextJson === lastSavedJson && !partialValidationError) {
      return true;
    }

    if (!rOpts.keepalive) {
      abortInFlight();
    }

    const mySeq = ++requestSeq;
    const controller = (!rOpts.keepalive && typeof AbortController === 'function')
      ? new AbortController()
      : null;
    activeAbortController = controller;
    lastFailedPayload = null;
    lastFailedPartialError = '';

    if (!rOpts.keepalive) {
      emitState({
        status: 'saving',
        errorMessage: partialValidationError || '',
        isValidationError: Boolean(partialValidationError),
        canRetry: false,
      });
    }

    try {
      await opts.saveFn(payloadToSend, {
        signal: controller ? controller.signal : undefined,
        keepalive: Boolean(rOpts.keepalive),
      });

      if (mySeq !== requestSeq) {
        return false;
      }

      if (activeAbortController === controller) {
        activeAbortController = null;
      }
      lastSavedJson = nextJson;

      if (typeof opts.onSuccess === 'function') {
        opts.onSuccess(payloadToSend);
      }

      if (partialValidationError) {
        emitState({
          status: 'error',
          errorMessage: partialValidationError,
          isValidationError: true,
          canRetry: false,
          lastSavedAt: Date.now(),
        });
      } else {
        emitState({
          status: 'saved',
          errorMessage: '',
          isValidationError: false,
          canRetry: false,
          lastSavedAt: Date.now(),
        });
      }
      return true;
    } catch (err: any) {
      if (err && err.name === 'AbortError') {
        return false;
      }
      if (mySeq !== requestSeq) {
        return false;
      }
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
      lastFailedPayload = payloadToSend;
      lastFailedPartialError = partialValidationError;
      const errMsg = (err && err.message) ? String(err.message) : 'Failed to save changes';
      emitState({
        status: 'error',
        errorMessage: partialValidationError ? (partialValidationError + ' (' + errMsg + ')') : errMsg,
        isValidationError: false,
        canRetry: true,
      });
      return false;
    }
  }

  function schedule(customDelayMs?: number) {
    clearDebounceTimer();
    pendingTrigger = true;
    const waitMs = typeof customDelayMs === 'number' && customDelayMs >= 0 ? customDelayMs : debounceMs;
    timerId = setTimeout(() => {
      timerId = null;
      saveNow();
    }, waitMs);
  }

  async function flush(flushOpts?: { keepalive?: boolean }): Promise<boolean> {
    if (!pendingTrigger && timerId === null) {
      return true;
    }
    return saveNow({ keepalive: Boolean(flushOpts && flushOpts.keepalive) });
  }

  async function retry(): Promise<boolean> {
    if (lastFailedPayload) {
      return saveNow({
        force: true,
        payloadOverride: lastFailedPayload,
        skipValidate: true,
        partialErrorOverride: lastFailedPartialError,
      });
    }
    return saveNow({ force: true });
  }

  function cancel() {
    clearDebounceTimer();
    pendingTrigger = false;
    abortInFlight();
    requestSeq++;
  }

  function getState(): AutoSaveState {
    return { ...state };
  }

  function hasPending(): boolean {
    return pendingTrigger || timerId !== null;
  }

  return {
    schedule,
    saveNow,
    flush,
    retry,
    cancel,
    getState,
    hasPending,
  };
}
