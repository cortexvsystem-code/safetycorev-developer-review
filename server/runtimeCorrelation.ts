type RuntimeRequestContext = {
  requestId: string;
  action: string;
};

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{8,128}$/;
const SAFE_ACTION = /^[A-Za-z0-9._:-]{0,80}$/;
const SAFE_ERROR_CODE = /^[A-Z0-9_:-]{2,80}$/;

function generatedRequestId() {
  const randomUuid = (globalThis as any)?.crypto?.randomUUID;
  if (typeof randomUuid === 'function') return `scv-${randomUuid.call((globalThis as any).crypto)}`;
  return `scv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

export function resolveRequestId(value: unknown) {
  const candidate = String(value || '').trim();
  return SAFE_REQUEST_ID.test(candidate) ? candidate : generatedRequestId();
}

export function sanitizeRuntimeAction(value: unknown) {
  const candidate = String(value || '').trim();
  if (SAFE_ACTION.test(candidate)) return candidate || 'unknown';
  return candidate.replace(/[^A-Za-z0-9._:-]/g, '_').slice(0, 80) || 'unknown';
}

export function beginRuntimeRequest(req: any, res: any): RuntimeRequestContext {
  const requestId = resolveRequestId(req?.headers?.['x-request-id']);
  const action = sanitizeRuntimeAction(req?.query?.action || req?.body?.action || 'unknown');
  if (typeof res?.setHeader === 'function') res.setHeader('X-Request-Id', requestId);
  return { requestId, action };
}

function normalizedStatus(error: any) {
  const value = Number(error?.status || 500);
  return Number.isFinite(value) && value >= 400 && value <= 599 ? value : 500;
}

export function classifyRuntimeError(error: any) {
  const status = normalizedStatus(error);
  const text = String(error?.message || '').toLowerCase();
  if ((text.includes('postgres') || text.includes('database') || text.includes('postgrest') || text.includes('supabase')) && text.includes('not configured')) return 'DATABASE_CONFIGURATION';
  if (text.includes('postgres') || text.includes('database') || text.includes('postgrest') || text.includes('supabase') || text.includes('rpc')) return 'DATABASE_UPSTREAM';
  if (status === 401) return 'AUTHENTICATION';
  if (status === 403) return 'AUTHORIZATION';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 429) return 'RATE_LIMIT';
  if (status === 503) return 'SERVICE_UNAVAILABLE';
  if (status >= 500) return 'SERVER_ERROR';
  return 'REQUEST_REJECTED';
}

function publicMessage(status: number, classification: string, fallbackMessage: string) {
  if (classification === 'DATABASE_CONFIGURATION' || classification === 'DATABASE_UPSTREAM' || classification === 'SERVICE_UNAVAILABLE') return 'Required service is temporarily unavailable';
  if (status === 401) return 'Authentication required';
  if (status === 403) return 'Not authorized for this operation';
  if (status === 404) return 'Requested record was not found';
  if (status === 409) return 'Request conflicts with the current record state';
  if (status === 429) return 'Too many requests; retry later';
  if (status >= 500) return fallbackMessage;
  return 'Request could not be processed';
}

function safeErrorCode(error: any) {
  const code = String(error?.code || '').trim();
  return SAFE_ERROR_CODE.test(code) ? code : undefined;
}

export function toPublicRuntimeError(scope: string, context: RuntimeRequestContext, error: any, fallbackMessage: string) {
  const status = normalizedStatus(error);
  const classification = classifyRuntimeError(error);
  const code = safeErrorCode(error);
  const safeScope = sanitizeRuntimeAction(scope);
  const suffix = code ? ` code=${code}` : '';
  console.error(`${safeScope} runtime error requestId=${context.requestId} action=${context.action} classification=${classification} status=${status}${suffix}`);
  return {
    status,
    classification,
    body: {
      error: publicMessage(status, classification, fallbackMessage),
      ...(code ? { code } : {}),
      requestId: context.requestId,
    },
  };
}
