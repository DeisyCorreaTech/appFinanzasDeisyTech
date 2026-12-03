import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  FileAudio,
  ImagePlus,
  Mic,
  Pencil,
  Send,
  Sparkles,
  Square,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  ExpenseCategory,
  formatCOP,
  formatIsoDateSpanish,
  getTodayIsoDate,
} from '../data/budgetData';

export interface AssistantRegisterExpenseArgs {
  amount: number;
  date: string;
  description: string;
  category: ExpenseCategory;
}

interface MediaAttachment {
  kind: 'image' | 'audio';
  mimeType: string;
  data: string; // raw base64
  dataUrl: string; // data:<mime>;base64,... for preview/playback
  label: string;
}

interface RegisteredExpenseSummary {
  amount: number;
  date: string;
  description: string;
  category: ExpenseCategory;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachment?: MediaAttachment;
  registeredExpenses?: RegisteredExpenseSummary[];
  isError?: boolean;
}

interface AssistantBudgetContext {
  userName: string;
  monthLabel: string;
  monthId: string;
  year: number;
  monthNumber: number;
  daysInMonth: number;
  baseBudget: number;
  totalIncome: number;
  effectiveBudget: number;
  totalSpent: number;
  availableBalance: number;
  expenseCount: number;
}

interface AssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  budgetContext: AssistantBudgetContext;
  onChangeUserName: (newName: string) => void;
  onRegisterExpense: (payload: AssistantRegisterExpenseArgs) => void;
}

interface AssistantApiResponse {
  text?: string;
  functionCalls?: Array<{
    id?: string;
    name: string;
    args: AssistantRegisterExpenseArgs;
  }>;
  modelUsed?: string;
  error?: string;
  code?: string;
  statusCode?: number;
}

const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: 'assistant-welcome',
  role: 'assistant',
  text: 'Hola, soy tu asistente financiero. Cuéntame qué acabas de pagar, sube la foto de un recibo o graba una nota de voz. También puedes preguntarme cómo va tu saldo este mes.',
};

const QUICK_SUGGESTIONS = [
  'Gasté 25.000 en almuerzo hoy',
  '¿Me alcanza para comprar unos tenis de 280.000?',
  '¿Cuánto saldo me queda este mes?',
];

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_RAW_BYTES = 12 * 1024 * 1024;

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo leer el archivo.'));
      }
    };
    reader.onerror = () => reject(new Error('Error leyendo el archivo adjunto.'));
    reader.readAsDataURL(blob);
  });
}

function optimizeImageFile(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1600;
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && file.size <= 1.5 * 1024 * 1024) {
        readBlobAsDataUrl(file)
          .then((dataUrl) => {
            const mimeType = file.type || 'image/jpeg';
            resolve({ dataUrl, mimeType });
          })
          .catch(reject);
        return;
      }

      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('No se pudo procesar la imagen.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = 'image/jpeg';
      const dataUrl = canvas.toDataURL(outputMime, 0.86);
      resolve({ dataUrl, mimeType: outputMime });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('El archivo seleccionado no es una imagen válida.'));
    };

    img.src = objectUrl;
  });
}

function formatRecordingTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function AssistantDrawer({
  isOpen,
  onClose,
  budgetContext,
  onChangeUserName,
  onRegisterExpense,
}: AssistantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    INITIAL_WELCOME_MESSAGE,
  ]);
  const [input, setInput] = useState('');
  const [pendingAttachment, setPendingAttachment] =
    useState<MediaAttachment | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // User name inline editor state
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(budgetContext.userName);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const discardRecordingRef = useRef(false);

  // Camera capture state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameDraft(budgetContext.userName);
  }, [budgetContext.userName]);

  const stopAudioStream = () => {
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
  };

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    if (!isOpen) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        discardRecordingRef.current = true;
        mediaRecorderRef.current.stop();
      }
      stopAudioStream();
      stopCameraStream();
      setIsRecording(false);
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isOpen, pendingAttachment, isCameraOpen]);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const interval = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [isCameraOpen]);

  const handleSaveUserName = () => {
    const trimmed = nameDraft.trim();
    if (trimmed) {
      onChangeUserName(trimmed.slice(0, 40));
    } else {
      setNameDraft(budgetContext.userName);
    }
    setIsEditingName(false);
  };

  const resolveErrorMessage = (
    status: number,
    data: AssistantApiResponse | null,
    fallbackMessage: string
  ): string => {
    const effectiveStatus = data?.statusCode ?? status;
    const code = data?.code ?? '';
    const serverText = data?.error?.trim() || fallbackMessage;

    if (
      effectiveStatus === 503 ||
      code === 'HIGH_DEMAND' ||
      /503|UNAVAILABLE|high demand|overloaded/i.test(serverText)
    ) {
      return 'El asistente está muy solicitado en este momento. Por favor, intenta de nuevo en un minuto.';
    }

    if (
      effectiveStatus === 429 ||
      code === 'QUOTA_EXCEEDED' ||
      /429|RESOURCE_EXHAUSTED|quota/i.test(serverText)
    ) {
      return 'He alcanzado mi límite de mensajes por ahora. Intenta de nuevo más tarde.';
    }

    return serverText;
  };

  const handleImageFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setMediaNotice(null);
    if (!file.type.startsWith('image/')) {
      setMediaNotice('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
      return;
    }
    if (file.size > MAX_IMAGE_RAW_BYTES) {
      setMediaNotice('La imagen supera los 12 MB permitidos. Elige una más liviana.');
      return;
    }

    try {
      const { dataUrl, mimeType } = await optimizeImageFile(file);
      const base64 = dataUrl.split(',')[1] ?? '';
      setPendingAttachment({
        kind: 'image',
        mimeType,
        data: base64,
        dataUrl,
        label: file.name || 'Imagen adjunta',
      });
    } catch (err) {
      setMediaNotice(
        err instanceof Error ? err.message : 'No se pudo cargar la imagen.'
      );
    }
  };

  const handleAudioFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setMediaNotice(null);
    if (!file.type.startsWith('audio/')) {
      setMediaNotice('Selecciona un archivo de audio válido (MP3, WAV, M4A, OGG o WebM).');
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setMediaNotice('El audio supera los 8 MB permitidos. Intenta con una nota más corta.');
      return;
    }

    try {
      const dataUrl = await readBlobAsDataUrl(file);
      const base64 = dataUrl.split(',')[1] ?? '';
      const cleanMime = (file.type || 'audio/mp3').split(';')[0].trim();
      setPendingAttachment({
        kind: 'audio',
        mimeType: cleanMime,
        data: base64,
        dataUrl,
        label: file.name || 'Audio adjunto',
      });
    } catch (err) {
      setMediaNotice(
        err instanceof Error ? err.message : 'No se pudo cargar el archivo de audio.'
      );
    }
  };

  const handleStartRecording = async () => {
    setMediaNotice(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMediaNotice(
        'Tu navegador no soporta grabación directa. Puedes subir un archivo de audio.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      const supportedMime = preferredTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      discardRecordingRef.current = false;

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          audioChunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        stopAudioStream();
        setIsRecording(false);

        if (discardRecordingRef.current) {
          audioChunksRef.current = [];
          return;
        }

        const rawMime = recorder.mimeType || supportedMime || 'audio/webm';
        const cleanMime = rawMime.split(';')[0].trim();
        const audioBlob = new Blob(audioChunksRef.current, { type: cleanMime });
        audioChunksRef.current = [];

        if (audioBlob.size < 256) {
          setMediaNotice('La grabación quedó muy corta. Intenta hablar un poco más.');
          return;
        }

        if (audioBlob.size > MAX_AUDIO_BYTES) {
          setMediaNotice('La nota de voz es demasiado larga. Intenta con menos duración.');
          return;
        }

        try {
          const dataUrl = await readBlobAsDataUrl(audioBlob);
          const base64 = dataUrl.split(',')[1] ?? '';
          setPendingAttachment({
            kind: 'audio',
            mimeType: cleanMime,
            data: base64,
            dataUrl,
            label: 'Nota de voz grabada',
          });
        } catch {
          setMediaNotice('No se pudo procesar la nota de voz grabada.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
    } catch (err) {
      stopAudioStream();
      setIsRecording(false);
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMediaNotice(
          'Permiso de micrófono denegado. Habilita el micrófono en tu navegador o sube un archivo de audio.'
        );
      } else if (name === 'NotFoundError') {
        setMediaNotice(
          'No se detectó un micrófono disponible. Puedes subir un archivo de audio.'
        );
      } else {
        setMediaNotice('No fue posible iniciar la grabación de voz.');
      }
    }
  };

  const handleStopRecording = (discard = false) => {
    discardRecordingRef.current = discard;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopAudioStream();
      setIsRecording(false);
    }
  };

  const handleOpenCamera = async () => {
    setMediaNotice(null);
    if (isCameraOpen) {
      stopCameraStream();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaNotice(
        'La cámara en vivo no está disponible aquí. Usa el botón de subir imagen.'
      );
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      cameraStreamRef.current = stream;
      setIsCameraOpen(true);
    } catch (err) {
      stopCameraStream();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMediaNotice(
          'Permiso de cámara denegado. Habilita la cámara o sube la foto del recibo desde tu dispositivo.'
        );
      } else if (name === 'NotFoundError') {
        setMediaNotice(
          'No se encontró una cámara activa. Usa el botón de subir imagen.'
        );
      } else {
        setMediaNotice('No se pudo abrir la cámara. Intenta subiendo una imagen.');
      }
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setMediaNotice('La cámara aún está iniciando. Intenta capturar en un segundo.');
      return;
    }

    const maxDim = 1600;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setMediaNotice('No se pudo capturar la fotografía.');
      return;
    }
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64 = dataUrl.split(',')[1] ?? '';

    setPendingAttachment({
      kind: 'image',
      mimeType: 'image/jpeg',
      data: base64,
      dataUrl,
      label: 'Foto de recibo capturada',
    });
    stopCameraStream();
  };

  const sendMessage = async (
    rawText: string,
    attachmentOverride?: MediaAttachment | null
  ) => {
    const trimmed = rawText.trim();
    const attachmentToSend =
      attachmentOverride !== undefined ? attachmentOverride : pendingAttachment;

    if ((!trimmed && !attachmentToSend) || isLoading) return;

    setMediaNotice(null);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      attachment: attachmentToSend ?? undefined,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setPendingAttachment(null);
    setIsLoading(true);

    try {
      const historyPayload = nextMessages
        .filter((msg) => !msg.isError && msg.id !== INITIAL_WELCOME_MESSAGE.id)
        .map((msg) => ({
          role: msg.role,
          text: msg.text,
          attachment: msg.attachment
            ? {
                kind: msg.attachment.kind,
                mimeType: msg.attachment.mimeType,
                data: msg.attachment.data,
              }
            : undefined,
        }));

      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyPayload,
          budgetContext: {
            ...budgetContext,
            todayIso: getTodayIsoDate(),
          },
        }),
      });

      let data: AssistantApiResponse | null = null;
      try {
        data = (await response.json()) as AssistantApiResponse;
      } catch {
        data = null;
      }

      if (!response.ok) {
        const friendlyOrTechnical = resolveErrorMessage(
          response.status,
          data,
          `Error del servidor (${response.status} ${response.statusText || 'sin detalle'}).`
        );
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: friendlyOrTechnical,
            isError: true,
          },
        ]);
        return;
      }

      const registeredExpenses: RegisteredExpenseSummary[] = [];
      const calls = data?.functionCalls ?? [];

      for (const call of calls) {
        if (call.name === 'registerExpense' && call.args) {
          onRegisterExpense(call.args);
          registeredExpenses.push(call.args);
        }
      }

      let assistantText = data?.text?.trim() ?? '';
      if (!assistantText && registeredExpenses.length > 0) {
        const first = registeredExpenses[0];
        assistantText = `¡Listo, ${budgetContext.userName}! He guardado tu gasto de ${formatCOP(first.amount)} en ${first.category} ("${first.description}").`;
      } else if (!assistantText) {
        assistantText =
          'Recibí tu mensaje, pero no obtuve texto de respuesta. ¿Puedes reformularlo?';
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: assistantText,
          registeredExpenses:
            registeredExpenses.length > 0 ? registeredExpenses : undefined,
        },
      ]);
    } catch (err) {
      const technicalMessage =
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con el servidor del asistente.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: technicalMessage,
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendMessage(input);
  };

  const showSuggestions = messages.length === 1 && !isLoading && !pendingAttachment;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="asistente-drawer-heading"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          {/* Slide-over Drawer Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md h-full flex flex-col bg-[#0B120F] border-l border-white/12 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/[0.08] bg-[#0D1613] shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl bg-[#5B3DF5]/20 border border-[#5B3DF5]/45 flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <Sparkles className="w-5 h-5 text-[#A796FF]" />
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="asistente-drawer-heading"
                      className="font-display text-base font-semibold text-white truncate"
                    >
                      Asistente financiero
                    </h2>
                    <p className="text-xs text-slate-400 truncate">
                      Texto, fotos de recibos y notas de voz
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar asistente"
                  className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Dynamic Context Bar: User Name + Available Balance */}
              <div className="mt-3.5 rounded-xl bg-[#111916] border border-white/[0.07] px-3.5 py-2.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 truncate">
                    Disponible · {budgetContext.monthLabel}
                  </span>
                  <span
                    className={`font-mono tabular-nums font-semibold whitespace-nowrap ${
                      budgetContext.availableBalance >= 0
                        ? 'text-[#22E584]'
                        : 'text-rose-400'
                    }`}
                  >
                    {formatCOP(budgetContext.availableBalance)}
                  </span>
                </div>

                <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-slate-400 min-w-0">
                    <User className="w-3.5 h-3.5 text-[#A796FF] shrink-0" aria-hidden="true" />
                    {isEditingName ? (
                      <div className="flex items-center gap-1.5">
                        <label htmlFor="asistente-user-name" className="sr-only">
                          Tu nombre
                        </label>
                        <input
                          id="asistente-user-name"
                          type="text"
                          value={nameDraft}
                          maxLength={40}
                          autoFocus
                          onChange={(e) => setNameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveUserName();
                            } else if (e.key === 'Escape') {
                              e.stopPropagation();
                              setNameDraft(budgetContext.userName);
                              setIsEditingName(false);
                            }
                          }}
                          className="w-32 px-2 py-0.5 rounded-md bg-[#0B120F] border border-white/15 text-xs text-white focus:outline-none focus:border-[#22E584]"
                        />
                        <button
                          type="button"
                          onClick={handleSaveUserName}
                          aria-label="Guardar nombre"
                          className="p-1 rounded-md bg-[#22E584]/20 text-[#22E584] hover:bg-[#22E584]/30 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <span className="truncate">
                        Hola, <strong className="text-slate-200 font-medium">{budgetContext.userName}</strong>
                      </span>
                    )}
                  </div>

                  {!isEditingName && (
                    <button
                      type="button"
                      onClick={() => setIsEditingName(true)}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      <span>Cambiar nombre</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#5B3DF5] text-white rounded-br-md shadow-[0_4px_16px_rgba(91,61,245,0.28)]'
                          : msg.isError
                            ? 'bg-rose-500/12 border border-rose-500/35 text-rose-200 rounded-bl-md'
                            : 'bg-[#121B17] border border-white/[0.08] text-slate-100 rounded-bl-md'
                      }`}
                    >
                      {msg.isError && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300 mb-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>No se pudo completar la consulta</span>
                        </div>
                      )}

                      {msg.attachment && msg.attachment.kind === 'image' && (
                        <div className="mb-2.5 overflow-hidden rounded-xl border border-white/15 bg-black/25">
                          <img
                            src={msg.attachment.dataUrl}
                            alt={msg.attachment.label}
                            className="max-h-48 w-full object-cover"
                          />
                        </div>
                      )}

                      {msg.attachment && msg.attachment.kind === 'audio' && (
                        <div className="mb-2.5 rounded-xl bg-black/25 border border-white/15 p-2">
                          <p className="text-[11px] text-white/85 mb-1.5 flex items-center gap-1.5">
                            <FileAudio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{msg.attachment.label}</span>
                          </p>
                          <audio
                            controls
                            src={msg.attachment.dataUrl}
                            className="w-full h-8"
                          />
                        </div>
                      )}

                      {msg.text && (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      )}

                      {msg.registeredExpenses && msg.registeredExpenses.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {msg.registeredExpenses.map((exp, idx) => {
                            const dateInfo = formatIsoDateSpanish(exp.date);
                            return (
                              <div
                                key={`${msg.id}-exp-${idx}`}
                                className="rounded-xl bg-emerald-500/12 border border-emerald-500/35 px-3 py-2.5 flex items-start gap-2.5"
                              >
                                <CheckCircle2
                                  className="w-4 h-4 text-[#22E584] shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <div className="min-w-0 flex-1 text-xs">
                                  <p className="font-semibold text-[#22E584]">
                                    Gasto registrado en tu presupuesto
                                  </p>
                                  <p className="text-white font-medium mt-0.5 truncate">
                                    {exp.description}
                                  </p>
                                  <p className="text-slate-300 mt-0.5 font-mono tabular-nums">
                                    {formatCOP(exp.amount)} · {exp.category} ·{' '}
                                    {dateInfo.fullDateLabel}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Quick Suggestions before first message */}
              {showSuggestions && (
                <div className="pt-1 space-y-2">
                  <p className="text-xs font-medium text-slate-400">
                    Prueba con un ejemplo o adjunta un recibo / audio:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => void sendMessage(suggestion, null)}
                        className="text-left px-3 py-1.5 rounded-xl bg-[#131C18] hover:bg-[#192520] border border-white/10 hover:border-emerald-500/35 text-xs text-slate-200 transition-colors cursor-pointer"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Animated "escribiendo..." loading indicator */}
              {isLoading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-start"
                >
                  <div className="rounded-2xl rounded-bl-md bg-[#121B17] border border-white/[0.08] px-4 py-3 flex items-center gap-2 text-xs text-slate-300">
                    <span>escribiendo</span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#22E584] animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#22E584] animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#22E584] animate-bounce" />
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Inline Camera Capture Panel */}
            {isCameraOpen && (
              <div className="px-4 py-3 border-t border-white/[0.08] bg-[#0F1814] space-y-2.5 shrink-0">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Enfoca tu recibo o ticket</span>
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
                <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full max-h-48 object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="w-full h-9 rounded-xl bg-[#22E584] hover:bg-[#34F599] text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>Tomar foto del recibo</span>
                </button>
              </div>
            )}

            {/* Composer & Media Controls */}
            <form
              onSubmit={handleSubmit}
              className="px-4 py-3.5 border-t border-white/[0.08] bg-[#0D1613] space-y-2.5 shrink-0"
            >
              {/* Permission / Media Warning Banner */}
              {mediaNotice && (
                <div
                  role="alert"
                  className="rounded-xl bg-amber-500/12 border border-amber-400/30 px-3 py-2 flex items-start justify-between gap-2 text-xs text-amber-200"
                >
                  <span>{mediaNotice}</span>
                  <button
                    type="button"
                    onClick={() => setMediaNotice(null)}
                    aria-label="Cerrar aviso"
                    className="text-amber-300 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Pending Image/Audio Attachment Preview */}
              {pendingAttachment && (
                <div className="rounded-xl bg-[#121C18] border border-white/12 p-2.5 flex items-center justify-between gap-3">
                  {pendingAttachment.kind === 'image' ? (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={pendingAttachment.dataUrl}
                        alt={pendingAttachment.label}
                        className="w-11 h-11 rounded-lg object-cover border border-white/10 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">
                          {pendingAttachment.label}
                        </p>
                        <p className="text-[11px] text-[#22E584]">
                          Imagen lista para analizar
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-xs font-medium text-white truncate flex items-center gap-1.5">
                        <FileAudio className="w-3.5 h-3.5 text-[#22E584] shrink-0" aria-hidden="true" />
                        <span>{pendingAttachment.label}</span>
                      </p>
                      <audio
                        controls
                        src={pendingAttachment.dataUrl}
                        className="w-full h-7"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    aria-label="Quitar archivo adjunto"
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 text-slate-300 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Active Voice Recording Strip */}
              {isRecording && (
                <div className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-rose-200 font-medium">
                    <Mic className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                    <span className="font-mono tabular-nums">
                      Grabando nota de voz · {formatRecordingTimer(recordingSeconds)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStopRecording(true)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStopRecording(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-semibold cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Listo</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Hidden File Pickers */}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileChange}
                className="hidden"
              />
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                onChange={handleAudioFileChange}
                className="hidden"
              />

              {/* Multimodal Action Toolbar */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => imageInputRef.current?.click()}
                  title="Subir foto o captura de recibo"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#131C18] hover:bg-[#192520] border border-white/10 text-xs text-slate-200 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#22E584]" aria-hidden="true" />
                  <span>Subir imagen</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => void handleOpenCamera()}
                  title="Tomar foto con cámara"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    isCameraOpen
                      ? 'bg-[#22E584]/15 border-[#22E584]/45 text-[#22E584]'
                      : 'bg-[#131C18] hover:bg-[#192520] border-white/10 text-slate-200'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5 text-[#22E584]" aria-hidden="true" />
                  <span>Cámara</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() =>
                    isRecording
                      ? handleStopRecording(false)
                      : void handleStartRecording()
                  }
                  title="Grabar nota de voz"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    isRecording
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                      : 'bg-[#131C18] hover:bg-[#192520] border-white/10 text-slate-200'
                  }`}
                >
                  <Mic
                    className={`w-3.5 h-3.5 ${
                      isRecording ? 'text-rose-400' : 'text-[#A796FF]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{isRecording ? 'Detener voz' : 'Grabar voz'}</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => audioInputRef.current?.click()}
                  title="Cargar archivo de audio"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#131C18] hover:bg-[#192520] border border-white/10 text-xs text-slate-200 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <FileAudio className="w-3.5 h-3.5 text-[#A796FF]" aria-hidden="true" />
                  <span>Subir audio</span>
                </button>
              </div>

              {/* Text Input + Send */}
              <div className="flex items-center gap-2">
                <label htmlFor="asistente-input" className="sr-only">
                  Escribe un gasto o consulta sobre tu presupuesto
                </label>
                <input
                  ref={inputRef}
                  id="asistente-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={isLoading || isRecording}
                  placeholder={
                    pendingAttachment
                      ? 'Agrega un comentario opcional o envía...'
                      : 'Ej. Gasté 500 en comida hoy...'
                  }
                  maxLength={300}
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-[#111916] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/30 disabled:opacity-60 transition-colors"
                />
                <button
                  type="submit"
                  disabled={
                    isLoading || isRecording || (!input.trim() && !pendingAttachment)
                  }
                  aria-label="Enviar mensaje"
                  className="w-10 h-10 rounded-xl bg-[#5B3DF5] hover:bg-[#6E53F7] disabled:opacity-45 disabled:hover:bg-[#5B3DF5] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
