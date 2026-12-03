import React, { useState, useEffect, useRef } from 'react';
import LessonHeader from '../components/LessonHeader';
import QuestionStatement from '../components/QuestionStatement';
import AnswerOptions from '../components/AnswerOptions';
import FeedbackBanner from '../components/FeedbackBanner';
import OutOfLivesModal from '../components/OutOfLivesModal';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

/**
 * @param {function} onStartReview - Abre a lição de revisão
 * @param {object|null} hearts - Estado de vidas compartilhado (vem do App)
 * @param {function} onHeartsUpdated - Atualiza o estado de vidas no App
 */
export default function ExerciseScreen({
  onStartReview,
  hearts,
  onHeartsUpdated,
}) {
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [lesson, setLesson] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isCorrect, setIsCorrect] = useState(null);
  const [correctAnswer, setCorrectAnswer] = useState(null);
  const [isLoadingLesson, setIsLoadingLesson] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const lessonRef = useRef(null);

  useEffect(() => {
    lessonRef.current = lesson;
  }, [lesson]);

  const totalQuestions = 5;

  // O bloqueio vem do estado compartilhado: lives <= 0 ou is_blocked.
  // Também é acionado manualmente quando a API responde 403.
  const isOutOfLives =
    Boolean(hearts) && (hearts.lives <= 0 || hearts.is_blocked === true);

  const markOutOfLives = () => {
    if (onHeartsUpdated) {
      onHeartsUpdated({ lives: 0, is_blocked: true });
    }
  };

  const getOptionLabel = (option) => {
    if (typeof option === 'string') return option;
    return option.text ?? option.label ?? option.value ?? option.id;
  };

  const resetState = () => {
    setSelectedAnswer(null);
    setIsChecking(false);
    setIsCorrect(null);
    setCorrectAnswer(null);
    setIsSubmitting(false);
    setError(null);
  };

  useEffect(() => {
    let isMounted = true;

    const fetchLesson = async () => {
      setIsLoadingLesson(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/lessons/${currentQuestion}`);

        if (!response.ok) {
          if (response.status === 403) {
            if (onHeartsUpdated) {
              onHeartsUpdated({ lives: 0, is_blocked: true });
            }
            throw new Error(
              'Você não tem vidas suficientes para continuar. Por favor, faça uma revisão para recuperar vidas ou aguarde.'
            );
          }
          const detail =
            response.status === 404
              ? `Lição ${currentQuestion} não encontrada no servidor.`
              : 'Não foi possível carregar a lição.';
          throw new Error(detail);
        }

        const data = await response.json();
        if (isMounted) {
          setLesson(data);
        }
      } catch (err) {
        if (isMounted) {
          setLesson(null);
          setError(
            err instanceof TypeError
              ? 'Sem conexão com o servidor. Verifique se o backend está rodando.'
              : err.message
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingLesson(false);
        }
      }
    };

    fetchLesson();

    return () => {
      isMounted = false;
    };
  }, [currentQuestion, reloadKey, onHeartsUpdated]);

  // Chamado pelo modal quando uma vida regenera (lives > 0).
  const handleUnlock = () => {
    setError(null);

    // Se a lição não chegou a carregar por causa do 403, busca novamente.
    if (!lessonRef.current) {
      setReloadKey((prev) => prev + 1);
    }
  };

  const handleCloseLesson = () => {
    if (
      window.confirm(
        'Tem a certeza de que deseja sair? Perderá o progresso desta lição!'
      )
    ) {
      setCurrentQuestion(1);
      resetState();
    }
  };

  const validateAnswer = async () => {
    if (!lesson || !selectedAnswer) return;

    setIsSubmitting(true);
    setError(null);

    const matchedOption = lesson.options.find(
      (opt) => getOptionLabel(opt) === selectedAnswer
    );
    const answerPayload =
      matchedOption && typeof matchedOption === 'object'
        ? matchedOption.id
        : selectedAnswer;

    try {
      const response = await fetch(
        `${API_URL}/lessons/${currentQuestion}/validate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lesson_id: currentQuestion,
            answer: answerPayload,
          }),
        }
      );

      if (!response.ok) {
        if (response.status === 403) {
          markOutOfLives();
          throw new Error(
            'Você não tem vidas suficientes para continuar. Por favor, faça uma revisão para recuperar vidas ou aguarde.'
          );
        }
        const detail =
          response.status === 404
            ? 'Lição não encontrada.'
            : response.status === 422
              ? 'Alternativa inválida.'
              : 'Erro no servidor ao validar a resposta.';
        throw new Error(detail);
      }

      const data = await response.json();
      setIsCorrect(data.is_correct);
      setCorrectAnswer(data.correct_answer);

      // Atualiza o contador na hora; se lives chegou a 0 o modal abre
      // imediatamente, com o FeedbackBanner ainda visível ao fundo.
      if (data.hearts && onHeartsUpdated) {
        onHeartsUpdated(data.hearts);
      }

      setIsChecking(true);
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Sem conexão com o servidor. Verifique sua conexão e tente novamente.'
          : err.message
      );
      setIsChecking(false);
      setIsCorrect(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAction = () => {
    if (!isChecking) {
      validateAnswer();
    } else {
      setCurrentQuestion((prev) => Math.min(totalQuestions, prev + 1));
      resetState();
    }
  };

  const optionLabels = lesson?.options
    ? lesson.options.map(getOptionLabel)
    : [];

  return (
    <div className="min-h-screen bg-[#131f24] text-white flex flex-col justify-between">
      <LessonHeader
        currentStep={currentQuestion}
        totalSteps={totalQuestions}
        onClose={handleCloseLesson}
        lives={hearts?.lives}
        maxLives={hearts?.max_lives}
        nextRegenerationSeconds={hearts?.next_regeneration_seconds}
        onHeartsLoaded={onHeartsUpdated}
      />

      <main className="flex-1 flex flex-col items-center justify-center max-w-2xl w-full mx-auto px-4 pb-12">
        <div className="w-full p-6 border-2 border-gray-700 rounded-2xl bg-[#1b2b32] text-center space-y-4">
          <span className="text-xs uppercase tracking-wider text-green-400 font-bold">
            Exercício {currentQuestion} de {totalQuestions}
          </span>

          {isLoadingLesson ? (
            <p className="py-8 text-gray-300 font-semibold">
              Carregando exercício...
            </p>
          ) : lesson ? (
            <>
              <QuestionStatement prefix={lesson.question} code="" suffix="" />

              <div
                className={
                  isChecking || isSubmitting
                    ? 'pointer-events-none opacity-80'
                    : ''
                }
              >
                <AnswerOptions
                  options={optionLabels}
                  selectedOption={selectedAnswer}
                  onSelect={setSelectedAnswer}
                />
              </div>
            </>
          ) : isOutOfLives ? (
            <p className="py-8 text-gray-400">
              Exercício bloqueado: você está sem vidas.
            </p>
          ) : (
            <p className="py-8 text-gray-400">
              Nenhum exercício disponível nesta etapa.
            </p>
          )}
        </div>
      </main>

      <footer className="w-full border-t-2 border-gray-800 bg-[#131f24] relative z-10">
        {isChecking && (
          <FeedbackBanner isCorrect={isCorrect} correctAnswer={correctAnswer} />
        )}

        {error && !isOutOfLives && (
          <p
            role="alert"
            className="max-w-4xl mx-auto px-4 pt-4 text-sm font-bold text-red-400 text-center"
          >
            {error}
          </p>
        )}

        <div className="max-w-4xl mx-auto flex justify-between items-center p-4">
          <button
            onClick={() => {
              setCurrentQuestion((prev) => Math.max(1, prev - 1));
              resetState();
            }}
            disabled={currentQuestion === 1 || isChecking || isSubmitting}
            className="px-6 py-3 rounded-xl font-bold border-2 border-gray-600 text-gray-300 disabled:opacity-40 hover:bg-gray-800 transition"
          >
            Voltar
          </button>

          <button
            onClick={handleAction}
            disabled={
              !selectedAnswer || isSubmitting || isLoadingLesson || !lesson
            }
            className={`px-8 py-3 rounded-xl font-bold shadow-[0_4px_0_rgba(0,0,0,0.2)] active:translate-y-1 active:shadow-none transition-all disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed ${
              isChecking
                ? isCorrect
                  ? 'bg-green-500 text-green-950 shadow-[0_4px_0_#15803d]'
                  : 'bg-red-500 text-red-950 shadow-[0_4px_0_#991b1b]'
                : 'bg-green-500 text-green-950 hover:bg-green-600 shadow-[0_4px_0_#15803d]'
            }`}
          >
            {isSubmitting
              ? 'Verificando...'
              : !isChecking
                ? 'Verificar'
                : currentQuestion === totalQuestions
                  ? 'Concluir'
                  : 'Continuar'}
          </button>
        </div>
      </footer>

      {isOutOfLives && (
        <OutOfLivesModal
          nextRegenerationSeconds={hearts?.next_regeneration_seconds}
          onStartReview={onStartReview}
          onHeartsUpdated={onHeartsUpdated}
          onUnlock={handleUnlock}
        />
      )}
    </div>
  );
}
