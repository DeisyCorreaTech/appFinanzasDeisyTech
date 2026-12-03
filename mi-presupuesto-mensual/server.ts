import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import type { Content, FunctionDeclaration, GenerateContentResponse, Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Prioritized cascading model list (active free-tier models per Gemini API skill)
const FALLBACK_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

const VALID_EXPENSE_CATEGORIES = [
  'Alimentación',
  'Transporte',
  'Servicios públicos',
  'Ropa y compras personales',
  'Entretenimiento y ocio',
] as const;

type ValidCategory = (typeof VALID_EXPENSE_CATEGORIES)[number];

interface MediaAttachment {
  kind: 'image' | 'audio';
  mimeType: string;
  data: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
  attachment?: MediaAttachment;
}

interface BudgetContextPayload {
  userName?: string;
  monthLabel?: string;
  monthId?: string;
  year?: number;
  monthNumber?: number;
  daysInMonth?: number;
  baseBudget?: number;
  totalIncome?: number;
  effectiveBudget?: number;
  totalSpent?: number;
  availableBalance?: number;
  expenseCount?: number;
  todayIso?: string;
}

interface ExtractedFunctionCall {
  id?: string;
  name: string;
  args: {
    amount: number;
    date: string;
    description: string;
    category: ValidCategory;
  };
}

interface ModelAttemptError {
  model: string;
  statusCode: number;
  message: string;
}

const registerExpenseDeclaration: FunctionDeclaration = {
  name: 'registerExpense',
  description:
    'Registra un nuevo gasto financiero del usuario en pesos colombianos (COP) dentro de Mi Presupuesto Mensual.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      amount: {
        type: Type.NUMBER,
        description:
          'Monto del gasto en pesos colombianos (COP), número positivo sin puntos ni símbolos (ej. 500, 25000, 120000).',
      },
      date: {
        type: Type.STRING,
        description:
          'Fecha exacta del gasto en formato YYYY-MM-DD (ej. 2026-12-02).',
      },
      description: {
        type: Type.STRING,
        description:
          'Descripción corta y clara del gasto (entre 3 y 80 caracteres), por ejemplo "Almuerzo corriente" o "Taxi urbano".',
      },
      category: {
        type: Type.STRING,
        enum: [...VALID_EXPENSE_CATEGORIES],
        description:
          'Categoría exacta del gasto: Alimentación, Transporte, Servicios públicos, Ropa y compras personales, o Entretenimiento y ocio.',
      },
    },
    required: ['amount', 'date', 'description', 'category'],
  },
};

function formatServerCOP(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${formatted} COP` : `$${formatted} COP`;
}

function normalizeCategory(raw: unknown): ValidCategory {
  if (typeof raw !== 'string') return 'Alimentación';
  const clean = raw.trim();
  const exact = VALID_EXPENSE_CATEGORIES.find(
    (cat) => cat.toLowerCase() === clean.toLowerCase()
  );
  if (exact) return exact;

  const lower = clean.toLowerCase();
  if (
    lower.includes('comida') ||
    lower.includes('alimento') ||
    lower.includes('mercado') ||
    lower.includes('restaurante') ||
    lower.includes('almuerzo') ||
    lower.includes('café')
  ) {
    return 'Alimentación';
  }
  if (
    lower.includes('transporte') ||
    lower.includes('taxi') ||
    lower.includes('uber') ||
    lower.includes('bus') ||
    lower.includes('metro') ||
    lower.includes('gasolina')
  ) {
    return 'Transporte';
  }
  if (
    lower.includes('servicio') ||
    lower.includes('luz') ||
    lower.includes('agua') ||
    lower.includes('internet') ||
    lower.includes('gas') ||
    lower.includes('energía')
  ) {
    return 'Servicios públicos';
  }
  if (
    lower.includes('ropa') ||
    lower.includes('compra') ||
    lower.includes('zapato') ||
    lower.includes('camisa') ||
    lower.includes('personal')
  ) {
    return 'Ropa y compras personales';
  }
  if (
    lower.includes('entretenimiento') ||
    lower.includes('ocio') ||
    lower.includes('cine') ||
    lower.includes('concierto') ||
    lower.includes('juego')
  ) {
    return 'Entretenimiento y ocio';
  }
  return 'Alimentación';
}

function normalizeIsoDate(raw: unknown, fallbackIso: string): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallbackIso;
}

function extractStatusCode(err: unknown): number {
  if (!err || typeof err !== 'object') return 500;
  const record = err as Record<string, unknown>;
  const direct =
    typeof record.status === 'number'
      ? record.status
      : typeof record.code === 'number'
        ? record.code
        : typeof record.statusCode === 'number'
          ? record.statusCode
          : null;
  if (direct && direct >= 400 && direct <= 599) return direct;

  const msg =
    typeof record.message === 'string' ? record.message : String(err);

  if (/\b503\b|UNAVAILABLE|overloaded|high demand/i.test(msg)) return 503;
  if (/\b429\b|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) return 429;
  if (/\b404\b|NOT_FOUND|not found/i.test(msg)) return 404;
  if (/\b403\b|PERMISSION_DENIED/i.test(msg)) return 403;
  if (/\b400\b|INVALID_ARGUMENT|API_KEY_INVALID/i.test(msg)) return 400;
  return 500;
}

function extractErrorMessage(err: unknown): string {
  if (!err) return 'Error desconocido al consultar el modelo de IA.';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

function isFallbackEligibleStatus(statusCode: number): boolean {
  return statusCode === 429 || statusCode === 503 || statusCode === 404;
}

function extractPartsFromResponse(
  response: GenerateContentResponse,
  fallbackIsoDate: string
): { text: string; functionCalls: ExtractedFunctionCall[] } {
  const parts: Part[] = response.candidates?.[0]?.content?.parts ?? [];
  const textSegments: string[] = [];
  const functionCalls: ExtractedFunctionCall[] = [];

  for (const part of parts) {
    // Skip internal reasoning/thought summaries when building user-facing message text
    const isThought = Boolean((part as { thought?: boolean }).thought);
    if (typeof part.text === 'string' && part.text.trim() && !isThought) {
      textSegments.push(part.text.trim());
    }

    if (part.functionCall && part.functionCall.name === 'registerExpense') {
      const rawArgs = (part.functionCall.args ?? {}) as Record<string, unknown>;
      const rawAmount = Number(rawArgs.amount);
      const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : 0;
      if (amount > 0) {
        const rawDescription =
          typeof rawArgs.description === 'string' ? rawArgs.description.trim() : '';
        const description =
          rawDescription.length >= 2
            ? rawDescription.slice(0, 80)
            : 'Gasto registrado';

        functionCalls.push({
          id: part.functionCall.id,
          name: 'registerExpense',
          args: {
            amount,
            date: normalizeIsoDate(rawArgs.date, fallbackIsoDate),
            description,
            category: normalizeCategory(rawArgs.category),
          },
        });
      }
    }
  }

  return {
    text: textSegments.join('\n\n').trim(),
    functionCalls,
  };
}

function buildSystemInstruction(ctx: BudgetContextPayload, fallbackToday: string): string {
  const userName = ctx.userName?.trim() || 'Usuario';
  const monthLabel = ctx.monthLabel ?? 'Mes actual';
  const baseBudget = formatServerCOP(ctx.baseBudget ?? 0);
  const totalIncome = formatServerCOP(ctx.totalIncome ?? 0);
  const effectiveBudget = formatServerCOP(ctx.effectiveBudget ?? 0);
  const totalSpent = formatServerCOP(ctx.totalSpent ?? 0);
  const availableBalance = formatServerCOP(ctx.availableBalance ?? 0);
  const expenseCount = ctx.expenseCount ?? 0;
  const todayIso = ctx.todayIso ?? fallbackToday;

  return [
    'Eres el asistente financiero personal integrado de la aplicación "Mi Presupuesto Mensual" (Colombia, pesos colombianos COP).',
    'Responde siempre en español claro, breve, amable y práctico, como experto en finanzas personales.',
    '',
    'Contexto financiero actual del usuario:',
    `- Nombre del usuario: ${userName}`,
    `- Mes activo en pantalla: ${monthLabel}`,
    `- Fecha de referencia ("hoy"): ${todayIso}`,
    `- Presupuesto mensual base: ${baseBudget}`,
    `- Ingresos adicionales del mes: ${totalIncome}`,
    `- Presupuesto total disponible para gastar (base + ingresos): ${effectiveBudget}`,
    `- Total gastado en el mes (${expenseCount} gastos): ${totalSpent}`,
    `- Saldo disponible actual: ${availableBalance}`,
    '',
    'Reglas de comportamiento:',
    '1. Usa exclusivamente los datos del contexto financiero anterior para responder preguntas sobre presupuesto, gastos o saldo disponible.',
    '2. Cuando el usuario indique que gastó o pagó algo (por ejemplo: "Gasté 500 en comida hoy", "Pagué 45 mil en taxi ayer", "Compré un café de 12.000"), llama inmediatamente a la función `registerExpense`.',
    '3. Parámetros de `registerExpense`:',
    '   - `amount`: número positivo en COP. Respeta el número exacto si dice "500" (500) o convierte expresiones coloquiales claras como "45 mil" (45000) o "120k" (120000).',
    `   - \`date\`: formato estricto YYYY-MM-DD. Si dice "hoy", usa ${todayIso}. Si dice "ayer", resta 1 día a ${todayIso}.`,
    '   - `description`: descripción corta y natural del gasto.',
    `   - \`category\`: elige estrictamente una de: ${VALID_EXPENSE_CATEGORIES.join(', ')}.`,
    '4. Siempre confirma de forma breve y amable los datos del gasto (monto en COP, categoría, descripción y fecha) antes o después de ejecutar la función.',
    '5. Si falta el monto o no es claro qué se gastó, pide amablemente el dato faltante antes de llamar a `registerExpense`.',
    '6. Mantén tus respuestas concisas (máximo 3 o 4 líneas), sin tecnicismos innecesarios.',
    '',
    'Reglas extendidas para imagen, audio, validación y contexto dinámico:',
    '7. Imagen (ticket, recibo, captura de compra o apunte de gasto): extrae monto, fecha y descripción. Si la imagen está borrosa, no se lee con claridad o falta alguno de esos datos (monto, fecha o descripción), pregunta al usuario antes de guardar y NO inventes ni supongas datos faltantes.',
    '8. Audio (nota de voz o archivo de audio): transcribe lo escuchado de forma breve y extrae monto, fecha y descripción. Si falta algún dato o no se entiende con claridad, solicita aclaración antes de guardar y NO inventes datos.',
    '9. Validación de contenido: si la imagen o el audio no tienen relación con gastos, compras o finanzas de Mi Presupuesto Mensual, indica amablemente que no puedes procesarlo ni registrarlo y NO llames a `registerExpense`.',
    `10. Regla de registro y trato personal: usa siempre la herramienta \`registerExpense\` únicamente cuando los datos estén confirmados. Al finalizar un registro, dirígete al usuario por su nombre (ej: "¡Listo, ${userName}! He guardado tu gasto...").`,
    `11. Consultas de compras y contexto dinámico: cuando el usuario pregunte si puede hacer una compra o cuánto le afecta un gasto, compara el monto consultado contra el saldo disponible actual (${availableBalance}). Usa siempre la fecha actual (${todayIso}), el nombre del usuario (${userName}) y el saldo disponible (${availableBalance}) recibidos en cada mensaje.`,
  ].join('\n');
}

const ALLOWED_IMAGE_MIME_PREFIX = 'image/';
const ALLOWED_AUDIO_MIME_PREFIX = 'audio/';

function sanitizeAttachment(raw?: MediaAttachment): MediaAttachment | null {
  if (!raw || typeof raw.data !== 'string' || typeof raw.mimeType !== 'string') {
    return null;
  }
  const baseMime = raw.mimeType.split(';')[0].trim().toLowerCase();
  const cleanData = raw.data.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanData) return null;

  if (raw.kind === 'image' && baseMime.startsWith(ALLOWED_IMAGE_MIME_PREFIX)) {
    return { kind: 'image', mimeType: baseMime, data: cleanData };
  }
  if (raw.kind === 'audio' && baseMime.startsWith(ALLOWED_AUDIO_MIME_PREFIX)) {
    return { kind: 'audio', mimeType: baseMime, data: cleanData };
  }
  return null;
}

function buildGeminiContents(messages: IncomingMessage[]): Content[] {
  const valid = messages.filter((m) => {
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) return false;
    const hasText = typeof m.text === 'string' && m.text.trim().length > 0;
    const hasMedia = Boolean(sanitizeAttachment(m.attachment));
    return hasText || hasMedia;
  });

  // Ensure Gemini conversation starts with a user turn
  const firstUserIdx = valid.findIndex((m) => m.role === 'user');
  const trimmed = firstUserIdx >= 0 ? valid.slice(firstUserIdx) : [];

  // Keep inlineData on the latest attachment turn (and immediate follow-ups) to keep requests fast
  let lastAttachmentIndex = -1;
  for (let i = trimmed.length - 1; i >= 0; i--) {
    if (sanitizeAttachment(trimmed[i].attachment)) {
      lastAttachmentIndex = i;
      break;
    }
  }

  return trimmed.map((msg, idx) => {
    const parts: Part[] = [];
    const attachment = sanitizeAttachment(msg.attachment);
    const shouldIncludeBinary =
      attachment !== null &&
      (idx === lastAttachmentIndex || idx >= trimmed.length - 3);

    if (attachment && shouldIncludeBinary) {
      parts.push({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      });
    }

    const trimmedText = typeof msg.text === 'string' ? msg.text.trim() : '';
    if (trimmedText) {
      parts.push({ text: trimmedText });
    } else if (attachment) {
      parts.push({
        text:
          attachment.kind === 'image'
            ? 'Analiza esta imagen: si es un recibo, ticket o captura de gasto, extrae monto, fecha y descripción sin inventar datos; si no trata de gastos, indícalo.'
            : 'Transcribe esta nota de voz o audio y extrae monto, fecha y descripción sin inventar datos; si no trata de gastos, indícalo.',
      });
    }

    return {
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/assistant', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        res.status(500).json({
          error:
            'No se encontró GEMINI_API_KEY en el servidor. Configura el secreto en Settings > Secrets.',
          code: 'MISSING_API_KEY',
          statusCode: 500,
        });
        return;
      }

      const body = (req.body ?? {}) as {
        messages?: IncomingMessage[];
        budgetContext?: BudgetContextPayload;
      };

      const incomingMessages = Array.isArray(body.messages) ? body.messages : [];
      const contents = buildGeminiContents(incomingMessages);

      if (contents.length === 0) {
        res.status(400).json({
          error: 'Envía un mensaje válido para consultar al asistente.',
          code: 'EMPTY_MESSAGES',
          statusCode: 400,
        });
        return;
      }

      const now = new Date();
      const serverTodayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const budgetContext = body.budgetContext ?? {};
      const fallbackIsoDate =
        typeof budgetContext.todayIso === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(budgetContext.todayIso)
          ? budgetContext.todayIso
          : serverTodayIso;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = buildSystemInstruction(budgetContext, serverTodayIso);
      const attemptErrors: ModelAttemptError[] = [];

      for (const modelName of FALLBACK_MODELS) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction,
              tools: [{ functionDeclarations: [registerExpenseDeclaration] }],
            },
          });

          const extracted = extractPartsFromResponse(response, fallbackIsoDate);
          res.json({
            text: extracted.text,
            functionCalls: extracted.functionCalls,
            modelUsed: modelName,
          });
          return;
        } catch (err) {
          const statusCode = extractStatusCode(err);
          const message = extractErrorMessage(err);
          attemptErrors.push({ model: modelName, statusCode, message });
          console.warn(
            `[assistant] Modelo ${modelName} falló (${statusCode}): ${message}`
          );

          if (isFallbackEligibleStatus(statusCode)) {
            continue;
          }

          // Non-fallback error (e.g., 400 invalid argument or 403 invalid API key)
          res.status(statusCode).json({
            error: message,
            statusCode,
            code: statusCode === 403 ? 'PERMISSION_DENIED' : 'GEMINI_ERROR',
            modelErrors: attemptErrors,
          });
          return;
        }
      }

      // All fallback models failed
      const has503 = attemptErrors.some((e) => e.statusCode === 503);
      const has429 = attemptErrors.some((e) => e.statusCode === 429);
      const finalStatus = has503
        ? 503
        : has429
          ? 429
          : attemptErrors[attemptErrors.length - 1]?.statusCode ?? 500;
      const lastError =
        attemptErrors[attemptErrors.length - 1]?.message ??
        'Todos los modelos de respaldo fallaron.';

      res.status(finalStatus).json({
        error: lastError,
        statusCode: finalStatus,
        code:
          finalStatus === 503
            ? 'HIGH_DEMAND'
            : finalStatus === 429
              ? 'QUOTA_EXCEEDED'
              : 'ALL_MODELS_FAILED',
        modelErrors: attemptErrors,
      });
    } catch (unexpectedErr) {
      const statusCode = extractStatusCode(unexpectedErr);
      const message = extractErrorMessage(unexpectedErr);
      res.status(statusCode).json({
        error: message,
        statusCode,
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Servidor ejecutándose en http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error fatal iniciando el servidor:', err);
  process.exit(1);
});
