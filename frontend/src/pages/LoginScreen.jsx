import { useEffect, useRef, useState } from 'react';
import { apiFetch, setStoredToken } from '../services/api';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

export default function LoginScreen({ onLoginSuccess }) {
  const googleBtnRef = useRef(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return false;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          setLoading(true);
          setError('');
          try {
            const data = await apiFetch('/auth/google', {
              method: 'POST',
              body: JSON.stringify({ credential: response.credential }),
            });
            setStoredToken(data.token);
            onLoginSuccess(data.user);
          } catch (err) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        },
      });

      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'signin_with',
        width: 320,
      });
      return true;
    };

    if (!initGoogle()) {
      const interval = setInterval(() => {
        if (initGoogle()) clearInterval(interval);
      }, 250);
      return () => clearInterval(interval);
    }
  }, [onLoginSuccess]);

  const handleDemoSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ name, email }),
      });
      setStoredToken(data.token);
      onLoginSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#131f24] text-white flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-[#1b2b32] border-2 border-gray-700 rounded-2xl p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-green-500/20 border border-green-500/40 text-3xl">
            🐍
          </div>
          <h1 className="text-3xl font-extrabold text-green-400 tracking-tight">
            DuoCode
          </h1>
          <p className="text-sm text-gray-300">
            Entre para salvar seu progresso nas trilhas de Python, XP e vidas.
          </p>
        </div>

        <div className="flex flex-col items-center gap-3">
          {GOOGLE_CLIENT_ID ? (
            <div ref={googleBtnRef} className="min-h-[44px]" />
          ) : (
            <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-center">
              Defina <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> e{' '}
              <code className="font-mono">GOOGLE_CLIENT_ID</code> para ativar o botão OAuth do Google.
            </p>
          )}
        </div>

        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-gray-700" />
          <span className="flex-shrink mx-3 text-xs uppercase text-gray-400 font-bold">
            ou acesso rápido por e-mail
          </span>
          <div className="flex-grow border-t border-gray-700" />
        </div>

        <form onSubmit={handleDemoSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-gray-400 mb-1">
              Nome
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Seu nome"
              className="w-full px-4 py-3 rounded-xl bg-[#0f191d] border border-gray-600 text-white focus:outline-none focus:border-green-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-gray-400 mb-1">
              E-mail
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com"
              className="w-full px-4 py-3 rounded-xl bg-[#0f191d] border border-gray-600 text-white focus:outline-none focus:border-green-500"
            />
          </div>

          {error && (
            <p className="text-sm font-bold text-red-400 text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl font-extrabold bg-green-500 hover:bg-green-400 text-green-950 shadow-[0_4px_0_#15803d] active:translate-y-1 active:shadow-none transition disabled:opacity-50"
          >
            {loading ? 'Entrando...' : 'Continuar'}
          </button>
        </form>
      </div>
    </div>
  );
}