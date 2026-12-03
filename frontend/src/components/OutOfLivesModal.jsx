import { useCallback, useEffect, useRef, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

// Quando o servidor ainda não regenerou a vida no instante em que o timer
// chega a 0 (arredondamento de segundos), tenta de novo após alguns segundos.
const RETRY_SECONDS = 2;
const ERROR_RETRY_SECONDS = 5;

function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Modal de bloqueio exibido quando o usuário fica sem vidas (#46).
 *
 * - Mostra um timer regressivo MM:SS baseado em `next_regeneration_seconds`.
 * - Ao montar, sincroniza com GET /hearts (tempo exato e vidas atuais).
 * - Quando o timer chega a 0, consulta GET /hearts novamente; se `lives > 0`,
 *   avisa o pai via `onHeartsUpdated` e `onUnlock` (o pai deixa de renderizar o modal).
 * - Oferece o botão "Fazer Lição de Revisão" para recuperar 1 vida na hora.
 *
 * @param {number} [nextRegenerationSeconds] - Segundos iniciais até a próxima vida
 * @param {function} onStartReview - Abre a lição de revisão
 * @param {function} [onHeartsUpdated] - Recebe o objeto de GET /hearts a cada sincronização
 * @param {function} [onUnlock] - Chamada quando as vidas voltam a ser > 0
 */
export default function OutOfLivesModal({
  nextRegenerationSeconds = 0,
  onStartReview,
  onHeartsUpdated,
  onUnlock,
}) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor(Number(nextRegenerationSeconds) || 0))
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState(null);

  const initialSecondsRef = useRef(nextRegenerationSeconds);
  const deadlineRef = useRef(null);
  const isSyncingRef = useRef(false);
  const isMountedRef = useRef(false);
  const onHeartsUpdatedRef = useRef(onHeartsUpdated);
  const onUnlockRef = useRef(onUnlock);

  useEffect(() => {
    onHeartsUpdatedRef.current = onHeartsUpdated;
    onUnlockRef.current = onUnlock;
  }, [onHeartsUpdated, onUnlock]);

  const applySeconds = useCallback((seconds) => {
    const safe = Math.max(0, Math.floor(Number(seconds) || 0));
    deadlineRef.current = Date.now() + safe * 1000;
    setSecondsLeft(safe);
  }, []);

  const syncHearts = useCallback(async () => {
    if (isSyncingRef.current) return;

    isSyncingRef.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      const response = await fetch(`${API_URL}/hearts`);

      if (!response.ok) {
        throw new Error('Não foi possível atualizar suas vidas.');
      }

      const data = await response.json();

      if (!isMountedRef.current) return;

      if (onHeartsUpdatedRef.current) {
        onHeartsUpdatedRef.current(data);
      }

      if (data.lives > 0) {
        // Vida regenerada: o pai remove o modal e desbloqueia a tela.
        if (onUnlockRef.current) {
          onUnlockRef.current(data);
        }
        return;
      }

      applySeconds(
        data.next_regeneration_seconds > 0
          ? data.next_regeneration_seconds
          : RETRY_SECONDS
      );
    } catch (err) {
      if (!isMountedRef.current) return;

      setSyncError(
        err instanceof TypeError
          ? 'Sem conexão com o servidor. Tentando novamente...'
          : `${err.message} Tentando novamente...`
      );
      applySeconds(ERROR_RETRY_SECONDS);
    } finally {
      isSyncingRef.current = false;

      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  }, [applySeconds]);

  // Ao abrir: usa o tempo recebido e confirma com o backend.
  useEffect(() => {
    isMountedRef.current = true;

    const initial = Math.floor(Number(initialSecondsRef.current) || 0);
    if (initial > 0) {
      applySeconds(initial);
    }

    syncHearts();

    return () => {
      isMountedRef.current = false;
    };
  }, [applySeconds, syncHearts]);

  // Timer regressivo baseado em um prazo fixo (não acumula atraso).
  useEffect(() => {
    const intervalId = setInterval(() => {
      if (deadlineRef.current === null) return;

      const remaining = Math.max(
        0,
        Math.ceil((deadlineRef.current - Date.now()) / 1000)
      );

      setSecondsLeft(remaining);

      if (remaining === 0) {
        deadlineRef.current = null;
        syncHearts();
      }
    }, 500);

    return () => clearInterval(intervalId);
  }, [syncHearts]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 pt-6 pb-32 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="out-of-lives-title"
      aria-describedby="out-of-lives-description"
    >
      <div className="w-full max-w-md rounded-2xl border-2 border-red-500/50 bg-[#1b2b32] p-8 text-center shadow-2xl space-y-5">
        <div className="text-6xl" role="img" aria-hidden="true">
          💔
        </div>

        <h2
          id="out-of-lives-title"
          className="text-2xl font-extrabold text-red-400"
        >
          Você ficou sem vidas!
        </h2>

        <p id="out-of-lives-description" className="text-gray-300">
          Faça uma lição de revisão para recuperar 1 vida agora ou aguarde a
          próxima vida.
        </p>

        <div className="rounded-xl border border-gray-700 bg-[#131f24] px-4 py-4">
          <p className="text-sm font-semibold text-gray-400">
            Próxima vida em
          </p>
          <p
            role="timer"
            aria-live="off"
            className="mt-1 font-mono text-4xl font-black tabular-nums text-green-400"
          >
            {formatTime(secondsLeft)}
          </p>

          {isSyncing && secondsLeft === 0 && (
            <p className="mt-2 text-xs font-semibold text-gray-400 animate-pulse">
              Atualizando vidas...
            </p>
          )}
        </div>

        {syncError && (
          <p role="alert" className="text-sm font-bold text-red-400">
            {syncError}
          </p>
        )}

        <div className="space-y-2">
          <button
            type="button"
            onClick={onStartReview}
            autoFocus
            className="w-full rounded-xl bg-green-500 px-6 py-3 font-extrabold text-green-950 shadow-[0_4px_0_#15803d] transition-all hover:bg-green-600 active:translate-y-1 active:shadow-none focus:outline-none focus:ring-2 focus:ring-green-300"
          >
            Fazer Lição de Revisão
          </button>
          <p className="text-xs text-gray-400">
            Acerte 3 questões na revisão para recuperar 1 vida na hora.
          </p>
        </div>
      </div>
    </div>
  );
}
