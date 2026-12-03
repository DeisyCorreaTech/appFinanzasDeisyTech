import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';
import { FormEvent, useState } from 'react';
import { auth, googleProvider } from '../firebase';

type AuthMode = 'login' | 'register';

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos. Verifica tus datos e intenta de nuevo.';
    case 'auth/email-already-in-use':
      return 'Este correo ya está registrado. Cambia a "Iniciar sesión" para entrar.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Ingresa un correo electrónico válido.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Se cerró la ventana de Google antes de completar el acceso.';
    case 'auth/popup-blocked':
      return 'Tu navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes e intenta de nuevo.';
    case 'auth/operation-not-allowed':
      return 'El método de correo y contraseña no está activado aún en Firebase Console (Authentication > Sign-in method > Email/Password). Puedes activarlo o usar "Entrar rápido con Google".';
    case 'auth/too-many-requests':
      return 'Demasiados intentos seguidos. Espera un momento antes de volver a intentar.';
    case 'auth/network-request-failed':
      return 'Error de conexión. Verifica tu acceso a internet e intenta de nuevo.';
    default:
      return error instanceof Error
        ? error.message
        : 'No fue posible iniciar sesión. Intenta de nuevo.';
  }
}

export function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleModeChange = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Ingresa un correo electrónico válido.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (mode === 'register' && name.trim().length < 2) {
      setErrorMessage('Escribe tu nombre (mínimo 2 caracteres) para personalizar tu cuenta.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        const credential = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        const cleanName = name.trim().slice(0, 60);
        if (cleanName) {
          await updateProfile(credential.user, { displayName: cleanName });
        }
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const busy = isSubmitting || isGoogleLoading;

  return (
    <div className="relative min-h-screen bg-[#050807] text-slate-100 flex items-center justify-center px-4 py-10 overflow-hidden">
      {/* Ambient Background Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 -left-24 w-[640px] h-[420px] rounded-full bg-emerald-600/14 blur-[130px]" />
        <div className="absolute top-1/3 -right-32 w-[560px] h-[460px] rounded-full bg-[#5B3DF5]/14 blur-[150px]" />
      </div>

      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md"
      >
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#22E584]/15 border border-[#22E584]/35 mb-4">
            <Wallet className="w-6 h-6 text-[#22E584]" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Mi Presupuesto Mensual
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Controla tus gastos en pesos colombianos (COP) de forma privada
          </p>
        </div>

        {/* Auth Card */}
        <section className="rounded-2xl border border-white/10 bg-[#0B120F]/95 p-6 sm:p-7 shadow-[0_24px_70px_rgba(0,0,0,0.65)] space-y-5">
          {/* Segmented Mode Switcher */}
          <div
            role="tablist"
            aria-label="Modo de acceso"
            className="grid grid-cols-2 p-1 rounded-xl bg-[#111916] border border-white/[0.08]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => handleModeChange('login')}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => handleModeChange('register')}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Email & Password Form */}
          <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Nombre
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    maxLength={60}
                    disabled={busy}
                    placeholder="Ej. Camila"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#111916] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22E584] focus:ring-2 focus:ring-[#22E584]/25"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  disabled={busy}
                  placeholder="tu@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#111916] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22E584] focus:ring-2 focus:ring-[#22E584]/25"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'register' ? 'new-password' : 'current-password'
                  }
                  disabled={busy}
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-[#111916] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22E584] focus:ring-2 focus:ring-[#22E584]/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-full bg-[#5B3DF5] hover:bg-[#6E53F7] disabled:opacity-55 text-white text-sm font-semibold transition-all duration-150 cursor-pointer shadow-[0_4px_20px_rgba(91,61,245,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>
                {isSubmitting
                  ? 'Procesando...'
                  : mode === 'register'
                    ? 'Crear mi cuenta'
                    : 'Entrar a mi presupuesto'}
              </span>
              {!isSubmitting && (
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-white/10" />
            <span className="px-3 text-xs text-slate-400">
              o entra rápido con
            </span>
            <div className="flex-grow border-t border-white/10" />
          </div>

          {/* Quick Google Sign-In */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-11 inline-flex items-center justify-center gap-2.5 rounded-full bg-[#131C18] hover:bg-[#1A2621] border border-white/15 text-sm font-medium text-white transition-colors cursor-pointer disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
          >
            <svg
              aria-hidden="true"
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
            >
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>
              {isGoogleLoading ? 'Conectando con Google...' : 'Entrar rápido con Google'}
            </span>
          </button>

          <p className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#22E584] shrink-0" aria-hidden="true" />
            <span>Cada cuenta guarda únicamente sus propios gastos y presupuestos</span>
          </p>
        </section>
      </motion.main>
    </div>
  );
}
