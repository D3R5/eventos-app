import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { Event } from '@/contracts';
import { errorMessage } from '@/lib/errors';
import { withRetry } from '@/lib/retry';
import { services } from '@/services';

type UseAttendanceOptions = {
  event: Event | null;
  setEvent: (event: Event | null) => void;
  /** Se llama si falla la petición, después de revertir el estado visual. */
  onError?: (message: string) => void;
};

/**
 * Asistencia optimista (criterio 7):
 * 1. Cambia el botón y el contador de inmediato.
 * 2. Envía la petición al backend (operación idempotente según el contrato, con reintentos).
 * 3. Confirma con la respuesta del servidor o revierte el cambio si falla.
 * `busyRef` bloquea dobles pulsaciones aunque el re-render no haya llegado.
 */
export function useAttendance({ event, setEvent, onError }: UseAttendanceOptions) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const toggle = useCallback(async () => {
    if (!event || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);

    const previous = event;
    const nextIsAttending = !previous.isAttending;
    const optimistic: Event = {
      ...previous,
      isAttending: nextIsAttending,
      attendeeCount: Math.max(0, previous.attendeeCount + (nextIsAttending ? 1 : -1)),
    };

    setEvent(optimistic);
    AccessibilityInfo.announceForAccessibility(
      nextIsAttending ? 'Te anotaste en el evento.' : 'Ya no asistirás al evento.',
    );

    try {
      const updated = await withRetry(
        () => (nextIsAttending ? services.events.attend(previous.id) : services.events.cancelAttendance(previous.id)),
        { attempts: 3, baseDelayMs: 400, maxDelayMs: 4000 },
      );
      setEvent(updated);
      AccessibilityInfo.announceForAccessibility(
        updated.isAttending ? 'Asistencia confirmada.' : 'Asistencia cancelada.',
      );
    } catch (caught) {
      setEvent(previous);
      const message = errorMessage(caught);
      onError?.(message);
      AccessibilityInfo.announceForAccessibility(`No pudimos actualizar tu asistencia. ${message}`);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [event, onError, setEvent]);

  return { toggle, busy };
}
