import { useEffect, useState } from 'react';
import LessonHeader from '../components/LessonHeader';
import QuestionStatement from '../components/QuestionStatement';
import AnswerOptions from '../components/AnswerOptions';
import CodeEditor from '../components/CodeEditor';
import FeedbackBanner from '../components/FeedbackBanner';
import { apiFetch } from '../services/api';

export default function UnifiedLessonScreen({
  track,
  user,
  onUserUpdated,
  onExit,
  onStartReview,
}) {
  const [exercises, setExercises] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const [sessionXp, setSessionXp] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');
    setFinished(false);
    setSessionXp(0);

    apiFetch(`/tracks/${track.id}/session?count=5`)
      .then((data) => {
        if (!active) return;
        const list = data.exercises ?? [];
        setExercises(list);
        setCurrentIndex(0);
        setSelectedOption(null);
        setResult(null);
        setCode(list[0]?.starter_code ?? '');
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [track.id, reloadNonce]);

  const currentExercise = exercises[currentIndex] ?? null;
  const lives = user?.hearts?.lives ?? 5;
  const isOutOfLives = lives <= 0;

  const setupStep = (index) => {
    const next = exercises[index];
    if (!next) return;
    setCurrentIndex(index);
    setSelectedOption(null);
    setResult(null);
    setError('');
    setCode(next.starter_code ?? '');
  };

  const handleSubmit = async () => {
    if (!currentExercise || isSubmitting) return;
    setIsSubmitting(true);
    setError('');

    try {
      const payload =
        currentExercise.type === 'multiple_choice'
          ? {
              answer: currentExercise.options.find(
                (o) => o.text === selectedOption
              )?.id,
            }
          : { code };

      const data = await apiFetch(`/exercises/${currentExercise.id}/submit`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setResult(data);
      if (data.xp_gained) {
        setSessionXp((prev) => prev + data.xp_gained);
      }

      onUserUpdated((prev) => ({
        ...prev,
        xp: data.total_xp,
        hearts: data.hearts,
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrimaryClick = () => {
    if (result?.is_correct) {
      if (currentIndex + 1 >= exercises.length) {
        setFinished(true);
      } else {
        setupStep(currentIndex + 1);
      }
      return;
    }

    if (currentExercise?.type === 'multiple_choice' && result && !result.is_correct) {
      if (currentIndex + 1 >= exercises.length) {
        setFinished(true);
      } else {
        setupStep(currentIndex + 1);
      }
      return;
    }

    handleSubmit();
  };

  if (finished) {
    return (
      <div className="flex-1 bg-[#131f24] text-white flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-[#1b2b32] border-2 border-green-500/60 rounded-2xl p-8 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-green-500 text-[#131f24] flex items-center justify-center text-3xl font-black">
            ✓
          </div>
          <h2 className="text-2xl font-extrabold text-white">
            Rodada concluída!
          </h2>
          <p className="text-gray-300">
            Trilha: <strong className="text-green-400">{track.title}</strong>
          </p>
          <div className="py-2 px-4 rounded-xl bg-[#0f191d] border border-gray-700 inline-block font-bold text-yellow-400">
            +{sessionXp} XP ganhos nesta rodada
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={onExit}
              className="flex-1 py-3 rounded-xl font-bold border-2 border-gray-600 text-gray-200 hover:bg-gray-800 transition"
            >
              Voltar às Trilhas
            </button>
            <button
              type="button"
              disabled={isOutOfLives}
              onClick={() => setReloadNonce((n) => n + 1)}
              className="flex-1 py-3 rounded-xl font-bold bg-green-500 text-green-950 hover:bg-green-400 disabled:opacity-40 transition"
            >
              Nova Rodada
            </button>
          </div>
        </div>
      </div>
    );
  }

  const canSubmit =
    currentExercise?.type === 'multiple_choice'
      ? Boolean(selectedOption)
      : Boolean(code.trim());

  const showContinue =
    result?.is_correct ||
    (currentExercise?.type === 'multiple_choice' && result !== null);

  return (
    <div className="flex-1 bg-[#131f24] text-white flex flex-col justify-between">
      <LessonHeader
        currentStep={currentIndex + 1}
        totalSteps={exercises.length || 5}
        onClose={onExit}
        lives={lives}
      />

      <main className="flex-1 flex flex-col items-center justify-center max-w-3xl w-full mx-auto px-4 pb-10">
        <div className="w-full p-6 border-2 border-gray-700 rounded-2xl bg-[#1b2b32] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs uppercase tracking-wider text-green-400 font-bold">
              {track.title} • Questão {currentIndex + 1} de {exercises.length || 5}
            </span>

            {currentExercise && (
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full border ${
                  currentExercise.type === 'code'
                    ? 'bg-blue-500/15 text-blue-300 border-blue-500/40'
                    : 'bg-purple-500/15 text-purple-300 border-purple-500/40'
                }`}
              >
                {currentExercise.type === 'code'
                  ? 'Desafio de Código'
                  : 'Múltipla Escolha'}
              </span>
            )}
          </div>

          {isLoading ? (
            <p className="py-10 text-gray-300 font-semibold text-center">
              Sorteando exercícios da trilha...
            </p>
          ) : isOutOfLives ? (
            <div className="py-8 text-center space-y-4">
              <h2 className="text-2xl font-bold text-red-400">
                Você está sem vidas!
              </h2>
              <p className="text-gray-300">
                Complete uma revisão acertando 3 questões para recuperar uma vida.
              </p>
              <button
                type="button"
                onClick={onStartReview}
                className="px-6 py-3 rounded-xl font-bold bg-green-500 text-green-950 hover:bg-green-400 transition"
              >
                Fazer revisão
              </button>
            </div>
          ) : currentExercise ? (
            <>
              <div className="text-left">
                <QuestionStatement question={currentExercise.question} />
              </div>

              {currentExercise.type === 'multiple_choice' ? (
                <div
                  className={
                    result !== null || isSubmitting
                      ? 'pointer-events-none opacity-85'
                      : ''
                  }
                >
                  <AnswerOptions
                    options={currentExercise.options.map((o) => o.text)}
                    selectedOption={selectedOption}
                    onSelect={setSelectedOption}
                  />
                </div>
              ) : (
                <>
                  <CodeEditor
                    value={code}
                    onChange={(val) => {
                      setCode(val);
                      if (result && !result.is_correct) setResult(null);
                    }}
                    onRun={handleSubmit}
                    onReset={() => {
                      setCode(currentExercise.starter_code ?? '');
                      setResult(null);
                    }}
                    disabled={isSubmitting || Boolean(result?.is_correct)}
                  />

                  {result && (
                    <div className="w-full rounded-xl border border-gray-700 bg-[#0f191d] p-4 text-left">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs uppercase tracking-wider font-bold text-gray-400">
                          Saída da execução
                        </span>
                        {typeof result.total_tests === 'number' && (
                          <span
                            className={`text-xs font-bold ${
                              result.is_correct ? 'text-green-400' : 'text-red-400'
                            }`}
                          >
                            {result.passed_tests}/{result.total_tests} testes
                          </span>
                        )}
                      </div>
                      <pre className="font-mono text-sm text-gray-100 whitespace-pre-wrap break-words m-0">
                        {result.output || '(Sem saída no terminal)'}
                      </pre>
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <p className="py-8 text-center text-gray-400">
              {error || 'Nenhum exercício encontrado.'}
            </p>
          )}
        </div>
      </main>

      <footer className="w-full border-t-2 border-gray-800 bg-[#131f24] relative z-10">
        {result && (
          <FeedbackBanner
            isCorrect={result.is_correct}
            correctAnswer={result.correct_answer}
            message={
              result.is_correct
                ? result.xp_gained > 0
                  ? `Você ganhou +${result.xp_gained} XP!`
                  : 'Exercício já concluído anteriormente.'
                : result.error
            }
            passedTests={result.passed_tests}
            totalTests={result.total_tests}
          />
        )}

        {error && !result && (
          <p className="max-w-4xl mx-auto px-4 pt-4 text-sm font-bold text-red-400 text-center">
            {error}
          </p>
        )}

        <div className="max-w-4xl mx-auto flex justify-between items-center p-4">
          <button
            type="button"
            onClick={onExit}
            className="px-6 py-3 rounded-xl font-bold border-2 border-gray-600 text-gray-300 hover:bg-gray-800 transition"
          >
            Trilhas
          </button>

          <button
            type="button"
            onClick={handlePrimaryClick}
            disabled={
              isSubmitting ||
              isLoading ||
              !currentExercise ||
              isOutOfLives ||
              (!showContinue && !canSubmit)
            }
            className="px-8 py-3 rounded-xl font-bold bg-green-500 text-green-950 hover:bg-green-400 shadow-[0_4px_0_#15803d] active:translate-y-1 active:shadow-none transition-all disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {isSubmitting
              ? 'Verificando...'
              : showContinue
                ? currentIndex + 1 >= exercises.length
                  ? 'Concluir'
                  : 'Continuar'
                : currentExercise?.type === 'code'
                  ? 'Executar / Verificar'
                  : 'Verificar'}
          </button>
        </div>
      </footer>
    </div>
  );
}