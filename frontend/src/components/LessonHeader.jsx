import { useCallback, useEffect, useRef, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Cabeçalho da tela de exercício (#11 / #46)
 *
 * Busca as vidas reais em GET /hearts ao montar e também aceita props
 * controladas para atualização instantânea (sem recarregar a página).
 * Quando uma prop controlada é informada, ela tem prioridade sobre o
 * valor retornado pela API.
 *
 * @param {number} currentStep - Questão atual (ex: 1)
 * @param {number} totalSteps - Total de questões na lição (ex: 5)
 * @param {function} onClose - Função executada ao clicar no botão de fechar (X)
 * @param {number} [lives] - (Controlada) Vidas restantes
 * @param {number} [maxLives] - (Controlada) Máximo de vidas
 * @param {number} [nextRegenerationSeconds] - (Controlada) Segundos até a próxima vida
 * @param {function} [onHeartsLoaded] - Chamada com o objeto retornado por GET /hearts
 */
export default function LessonHeader({
  currentStep = 1,
  totalSteps = 5,
  onClose,
  lives,
  maxLives,
  nextRegenerationSeconds,
  onHeartsLoaded,
}) {
  const [remoteHearts, setRemoteHearts] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const onHeartsLoadedRef = useRef(onHeartsLoaded);

  useEffect(() => {
    onHeartsLoadedRef.current = onHeartsLoaded;
  }, [onHeartsLoaded]);

  const fetchHearts = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/hearts`);

      if (!response.ok) {
        throw new Error('Não foi possível carregar as vidas.');
      }

      const data = await response.json();

      setRemoteHearts(data);

      if (onHeartsLoadedRef.current) {
        onHeartsLoadedRef.current(data);
      }
    } catch (err) {
      console.error('Erro ao buscar vidas:', err);
    }
  }, []);

  // Sempre sincroniza com o backend ao montar, mesmo com props controladas,
  // para não exibir vidas desatualizadas (ex: regeneradas com o tempo).
  useEffect(() => {
    fetchHearts();
  }, [fetchHearts]);

  const displayLives =
    typeof lives === 'number' ? lives : remoteHearts?.lives;
  const displayMax =
    typeof maxLives === 'number' ? maxLives : (remoteHearts?.max_lives ?? 5);
  const sourceSeconds =
    typeof nextRegenerationSeconds === 'number'
      ? nextRegenerationSeconds
      : (remoteHearts?.next_regeneration_seconds ?? 0);

  const hasLives = typeof displayLives === 'number';

  // Contagem regressiva até a próxima vida; ao zerar, consulta GET /hearts.
  useEffect(() => {
    const seconds = Math.floor(Number(sourceSeconds) || 0);

    if (!hasLives || displayLives >= displayMax || seconds <= 0) {
      setRemaining(0);
      return undefined;
    }

    const deadline = Date.now() + seconds * 1000;
    setRemaining(seconds);

    const intervalId = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);

      if (left === 0) {
        clearInterval(intervalId);
        fetchHearts();
      }
    }, 500);

    return () => clearInterval(intervalId);
  }, [sourceSeconds, displayLives, displayMax, hasLives, fetchHearts]);

  // Calcula a porcentagem garantindo que fique entre 0% e 100%
  const progressPercentage = Math.min(
    100,
    Math.max(0, Math.round((currentStep / totalSteps) * 100))
  );

  const isEmpty = hasLives && displayLives <= 0;

  return (
    <header className="w-full max-w-4xl mx-auto px-4 pt-6 pb-4 flex items-center gap-4 bg-transparent">
      {/* Botão de Fechar / Sair da Lição */}
      <button
        onClick={onClose}
        type="button"
        aria-label="Sair da lição"
        title="Sair da lição"
        className="text-gray-400 hover:text-gray-200 transition-colors p-2 rounded-lg hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-6 w-6"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>

      {/* Barra de Progresso Visual */}
      <div
        className="flex-1 h-4 bg-gray-700 rounded-full overflow-hidden relative"
        role="progressbar"
        aria-valuenow={progressPercentage}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-green-500 rounded-full transition-all duration-500 ease-out relative"
          style={{ width: `${progressPercentage}%` }}
        >
          {/* Brilho superior clássico estilo Duolingo */}
          <div className="absolute top-1 left-2 right-2 h-1 bg-white/25 rounded-full" />
        </div>
      </div>

      {/* Indicador de Vidas (lives/max_lives) + timer de regeneração */}
      <div
        className="flex items-center gap-1.5 font-bold text-red-500 select-none"
        aria-label={
          hasLives
            ? `Vidas: ${displayLives} de ${displayMax}`
            : 'Carregando vidas'
        }
      >
        <span className="text-xl" role="img" aria-hidden="true">
          {isEmpty ? '💔' : '❤️'}
        </span>
        <span className="text-base tabular-nums">
          {hasLives ? `${displayLives}/${displayMax}` : '–'}
        </span>

        {remaining > 0 && (
          <span
            className="ml-1 text-xs font-semibold text-gray-400 tabular-nums"
            title="Tempo até a próxima vida"
          >
            {formatTime(remaining)}
          </span>
        )}
      </div>
    </header>
  );
}
