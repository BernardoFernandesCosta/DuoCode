import { useCallback, useState } from 'react';
import ExerciseScreen from './pages/ExerciseScreen';
import CodeExerciseScreen from './pages/CodeExerciseScreen';
import ReviewScreen from './pages/ReviewScreen';

// Formato igual ao retornado por GET /hearts (e por data.hearts nas validações).
const DEFAULT_HEARTS = {
  lives: 5,
  max_lives: 5,
  is_blocked: false,
  next_regeneration_at: null,
  next_regeneration_seconds: 0,
};

function App() {
  const [mode, setMode] = useState('multiple_choice');
  const [returnMode, setReturnMode] = useState('multiple_choice');

  // Fonte única de verdade das vidas, compartilhada entre as telas.
  // Começa como null até a primeira resposta do backend (GET /hearts via LessonHeader).
  const [hearts, setHearts] = useState(null);

  // Aceita o objeto completo do backend ou uma atualização parcial
  // (ex: { lives: 0, is_blocked: true } quando a API responde 403).
  // Também é usado pelo ReviewScreen via `onLivesUpdated`.
  const handleHeartsUpdated = useCallback((incoming) => {
    if (!incoming || typeof incoming !== 'object') return;

    setHearts((previous) => ({
      ...DEFAULT_HEARTS,
      ...previous,
      ...incoming,
    }));
  }, []);

  // Abre a revisão guardando de onde o usuário veio, sem sobrescrever
  // o returnMode caso a revisão já esteja aberta.
  function startReview() {
    if (mode !== 'review') {
      setReturnMode(mode);
    }
    setMode('review');
  }

  return (
    <div className="min-h-screen bg-[#131f24] flex flex-col">
      <nav
        aria-label="Tipo de exercício"
        className="w-full border-b border-gray-800 bg-[#0f191d] px-4 py-3"
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <span className="font-extrabold text-lg tracking-tight text-green-400">
            DuoCode
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('multiple_choice')}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition ${
                mode === 'multiple_choice'
                  ? 'bg-green-500 text-green-950'
                  : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              Múltipla Escolha
            </button>

            <button
              type="button"
              onClick={() => setMode('code')}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition ${
                mode === 'code'
                  ? 'bg-green-500 text-green-950'
                  : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              Editor de Código
            </button>

            <button
              type="button"
              onClick={startReview}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition ${
                mode === 'review'
                  ? 'bg-green-500 text-green-950'
                  : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              Revisão
            </button>
          </div>
        </div>
      </nav>

      <div className="flex-1 flex flex-col">
        {mode === 'multiple_choice' ? (
          <ExerciseScreen
            onStartReview={startReview}
            hearts={hearts}
            onHeartsUpdated={handleHeartsUpdated}
          />
        ) : mode === 'code' ? (
          <CodeExerciseScreen
            onStartReview={startReview}
            hearts={hearts}
            onHeartsUpdated={handleHeartsUpdated}
          />
        ) : (
          <ReviewScreen
            onBack={() => setMode(returnMode)}
            onLivesUpdated={handleHeartsUpdated}
          />
        )}
      </div>
    </div>
  );
}

export default App;
