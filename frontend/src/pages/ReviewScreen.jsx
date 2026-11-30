import { useEffect, useState } from 'react';
import { apiFetch } from '../services/api';

export default function ReviewScreen({ onBack, onHeartsUpdated }) {
  const [sessionId, setSessionId] = useState(null);
  const [exercises, setExercises] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [finished, setFinished] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    apiFetch('/review/session')
      .then((data) => {
        setSessionId(data.session_id);
        setExercises(data.exercises);
      })
      .catch((err) => setMessage(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleAnswer() {
    if (!selectedAnswer || isSubmitting) return;
    setIsSubmitting(true);
    setMessage('');

    const currentExercise = exercises[currentIndex];
    try {
      const data = await apiFetch('/review/validate', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          exercise_id: currentExercise.id,
          answer: selectedAnswer,
        }),
      });

      if (!data.is_correct) {
        setMessage('Resposta incorreta! Tente novamente.');
        setSelectedAnswer('');
        return;
      }

      if (data.completed) {
        setFinished(true);
        if (onHeartsUpdated) onHeartsUpdated(data.hearts);
      } else {
        setCurrentIndex((prev) => prev + 1);
        setSelectedAnswer('');
      }
    } catch (err) {
      setMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-300">
        Carregando revisão...
      </div>
    );
  }

  if (finished) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="bg-[#1c2b30] border border-green-500/40 rounded-2xl p-8 text-center max-w-md w-full space-y-5">
          <div className="text-6xl">❤️</div>
          <h2 className="text-2xl font-extrabold text-green-400">
            Revisão concluída!
          </h2>
          <p className="text-gray-300">
            Você acertou as 3 questões e recuperou uma vida.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="w-full bg-green-500 hover:bg-green-400 text-green-950 font-extrabold py-3 rounded-xl"
          >
            Voltar às Trilhas
          </button>
        </div>
      </div>
    );
  }

  const currentExercise = exercises[currentIndex];
  if (!currentExercise) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="bg-[#1c2b30] border border-gray-700 rounded-2xl p-8 text-center max-w-md w-full space-y-4">
          <p className="text-red-400">{message || 'Sem questões disponíveis.'}</p>
          <button
            type="button"
            onClick={onBack}
            className="bg-green-500 text-green-950 font-bold px-6 py-3 rounded-xl"
          >
            Voltar
          </button>
        </div>
      </div>
    );
  }

  const progress = ((currentIndex + 1) / exercises.length) * 100;

  return (
    <div className="flex-1 flex justify-center items-start px-4 py-10">
      <div className="w-full max-w-2xl bg-[#1c2b30] border border-gray-700 rounded-2xl p-6 sm:p-8 shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <span className="text-gray-300 font-semibold">
            Revisão • Questão {currentIndex + 1} de {exercises.length}
          </span>
          <span className="text-green-400 font-bold">{Math.round(progress)}%</span>
        </div>

        <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-green-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <h2 className="text-xl font-bold text-white mb-6">
          {currentExercise.question}
        </h2>

        <div className="flex flex-col gap-3">
          {currentExercise.options.map((opt) => {
            const isSelected = selectedAnswer === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isSubmitting}
                onClick={() => setSelectedAnswer(opt.id)}
                className={`w-full text-left flex items-center gap-4 p-4 rounded-xl border-2 transition ${
                  isSelected
                    ? 'border-green-400 bg-green-500/10 text-green-300'
                    : 'border-gray-600 bg-[#26383e] text-gray-200 hover:border-green-500'
                }`}
              >
                <span
                  className={`w-9 h-9 flex items-center justify-center rounded-lg font-extrabold shrink-0 ${
                    isSelected
                      ? 'bg-green-500 text-green-950'
                      : 'bg-gray-700 text-gray-200'
                  }`}
                >
                  {opt.id}
                </span>
                <span className="font-medium">{opt.text}</span>
              </button>
            );
          })}
        </div>

        {message && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-center">
            {message}
          </div>
        )}

        <button
          type="button"
          onClick={handleAnswer}
          disabled={!selectedAnswer || isSubmitting}
          className="w-full mt-6 bg-green-500 hover:bg-green-400 disabled:bg-gray-600 text-green-950 font-extrabold py-4 rounded-xl transition"
        >
          {isSubmitting ? 'Verificando...' : 'Confirmar resposta'}
        </button>

        <button
          type="button"
          onClick={onBack}
          className="w-full mt-3 text-gray-400 hover:text-white font-semibold py-2"
        >
          Voltar
        </button>
      </div>
    </div>
  );
}