import { useEffect, useState } from 'react';
import { apiFetch } from '../services/api';

export default function TracksScreen({ user, onSelectTrack, onStartReview }) {
  const [tracks, setTracks] = useState([]);
  const [summary, setSummary] = useState({ total_completed: 0, total_exercises: 500 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/tracks')
      .then((data) => {
        if (!active) return;
        setTracks(data.tracks);
        setSummary({
          total_completed: data.total_completed,
          total_exercises: data.total_exercises,
        });
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const outOfLives = (user?.hearts?.lives ?? 5) <= 0;

  return (
    <div className="flex-1 bg-[#131f24] text-white px-4 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-[#1b2b32] border-2 border-gray-700 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-green-400">
              Progresso Geral
            </span>
            <h1 className="text-2xl font-extrabold text-white mt-1">
              Trilhas de Aprendizado
            </h1>
            <p className="text-sm text-gray-300 mt-1">
              {summary.total_completed} de {summary.total_exercises} exercícios concluídos
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-4 py-2 rounded-xl bg-[#0f191d] border border-gray-700 text-center">
              <span className="block text-xs text-gray-400 font-bold">XP</span>
              <span className="text-lg font-extrabold text-yellow-400">
                ⚡ {user?.xp ?? 0}
              </span>
            </div>
            <div className="px-4 py-2 rounded-xl bg-[#0f191d] border border-gray-700 text-center">
              <span className="block text-xs text-gray-400 font-bold">VIDAS</span>
              <span className="text-lg font-extrabold text-red-400">
                ❤️ {user?.hearts?.lives ?? 5}
              </span>
            </div>
          </div>
        </div>

        {outOfLives && (
          <div className="bg-red-900/20 border-2 border-red-500/60 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="font-bold text-red-400">Você está sem vidas!</h2>
              <p className="text-sm text-gray-300">
                Faça uma revisão rápida de 3 questões para recuperar 1 vida.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartReview}
              className="px-5 py-2.5 rounded-xl font-bold bg-green-500 text-green-950 hover:bg-green-400 shrink-0"
            >
              Fazer Revisão
            </button>
          </div>
        )}

        {error && (
          <p className="text-center text-red-400 font-bold">{error}</p>
        )}

        {loading ? (
          <p className="text-center text-gray-300 py-10">Carregando trilhas...</p>
        ) : (
          <div className="space-y-4">
            {tracks.map((track) => (
              <div
                key={track.id}
                className="bg-[#1b2b32] border-2 border-gray-700 hover:border-green-500/70 rounded-2xl p-6 transition"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl">{track.icon}</span>
                      <h2 className="text-xl font-extrabold text-white">
                        {track.title}
                      </h2>
                    </div>
                    <p className="text-sm text-gray-300">{track.description}</p>
                  </div>

                  <button
                    type="button"
                    disabled={outOfLives}
                    onClick={() => onSelectTrack(track)}
                    className="px-6 py-3 rounded-xl font-extrabold bg-green-500 hover:bg-green-400 disabled:bg-gray-700 disabled:text-gray-400 text-green-950 shadow-[0_4px_0_#15803d] active:translate-y-1 active:shadow-none transition shrink-0"
                  >
                    Praticar
                  </button>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-gray-400">
                    <span>
                      {track.completed_exercises} / {track.total_exercises} exercícios
                    </span>
                    <span className="text-green-400">{track.progress_percent}%</span>
                  </div>
                  <div className="w-full h-3 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full transition-all duration-500"
                      style={{ width: `${track.progress_percent}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}