import { useEffect, useState } from 'react';
import LoginScreen from './pages/LoginScreen';
import TracksScreen from './pages/TracksScreen';
import UnifiedLessonScreen from './pages/UnifiedLessonScreen';
import ReviewScreen from './pages/ReviewScreen';
import { apiFetch, getStoredToken, setStoredToken } from './services/api';

function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [view, setView] = useState('tracks'); // 'tracks' | 'lesson' | 'review'
  const [selectedTrack, setSelectedTrack] = useState(null);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }

    apiFetch('/auth/me')
      .then((userData) => setUser(userData))
      .catch(() => setStoredToken(null))
      .finally(() => setCheckingSession(false));
  }, []);

  const handleLogout = async () => {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    setStoredToken(null);
    setUser(null);
    setSelectedTrack(null);
    setView('tracks');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#131f24] text-gray-300 flex items-center justify-center">
        Carregando DuoCode...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLoginSuccess={(loggedUser) => {
          setUser(loggedUser);
          setView('tracks');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#131f24] flex flex-col">
      <nav className="w-full border-b border-gray-800 bg-[#0f191d] px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setSelectedTrack(null);
              setView('tracks');
            }}
            className="font-extrabold text-lg tracking-tight text-green-400 hover:text-green-300"
          >
            DuoCode
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setView('tracks')}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${
                view === 'tracks'
                  ? 'bg-green-500 text-green-950'
                  : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              Trilhas
            </button>

            <button
              type="button"
              onClick={() => setView('review')}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${
                view === 'review'
                  ? 'bg-green-500 text-green-950'
                  : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              Revisão
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-gray-700">
              {user.avatar_url && (
                <img
                  src={user.avatar_url}
                  alt={user.name}
                  className="w-7 h-7 rounded-full"
                  referrerPolicy="no-referrer"
                />
              )}
              <span className="hidden sm:inline text-xs font-bold text-gray-200">
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs font-bold text-gray-400 hover:text-red-400 px-2 py-1 rounded hover:bg-gray-800 transition"
              >
                Sair
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="flex-1 flex flex-col">
        {view === 'lesson' && selectedTrack ? (
          <UnifiedLessonScreen
            track={selectedTrack}
            user={user}
            onUserUpdated={setUser}
            onExit={() => {
              setSelectedTrack(null);
              setView('tracks');
            }}
            onStartReview={() => setView('review')}
          />
        ) : view === 'review' ? (
          <ReviewScreen
            onBack={() => setView('tracks')}
            onHeartsUpdated={(hearts) =>
              setUser((prev) => ({ ...prev, hearts }))
            }
          />
        ) : (
          <TracksScreen
            user={user}
            onSelectTrack={(track) => {
              setSelectedTrack(track);
              setView('lesson');
            }}
            onStartReview={() => setView('review')}
          />
        )}
      </div>
    </div>
  );
}

export default App;