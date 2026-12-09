// WhatsApp outbound queue (phase 5).
// Honest scope: this module owns the queue, persistence, validation and the
// attempt log. Actual delivery requires a provider credential
// (WHATSAPP_PROVIDER_TOKEN + WHATSAPP_PHONE_NUMBER_ID, Meta Cloud API shape);
// without it messages stay `awaiting_provider` and nothing is claimed sent.
// The existing manual wa.me links in the UI are untouched.
import fs from 'node:fs';
import path from 'node:path';

export type WhatsappMessageStatus =
  | 'queued'
  | 'awaiting_provider'
  | 'sent'
  | 'failed';

export interface WhatsappQueuedMessage {
  id: string;
  toE164: string;
  body: string;
  templateName?: string;
  status: WhatsappMessageStatus;
  attempts: number;
  lastError: string;
  providerMessageId: string;
  createdAtIso: string;
  updatedAtIso: string;
}

const MAX_MESSAGES = 500;
const MAX_BODY_CHARS = 4096;
const MAX_ATTEMPTS = 3;

export function normalizeE164(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('00') ? digits.slice(2) : digits;
}

export function isValidE164(digits: string): boolean {
  return /^\d{8,15}$/.test(digits);
}

export function whatsappProviderConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(
    String(env.WHATSAPP_PROVIDER_TOKEN || '').trim() &&
      String(env.WHATSAPP_PHONE_NUMBER_ID || '').trim()
  );
}

export class WhatsappQueueStore {
  private filePath: string;
  private messages: WhatsappQueuedMessage[] = [];

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'whatsapp-queue.json');
    this.load();
  }

  private load(): void {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as WhatsappQueuedMessage[];
      if (Array.isArray(parsed)) {
        this.messages = parsed.filter((m) => m && typeof m.id === 'string');
      }
    } catch {
      this.messages = [];
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.messages, null, 2), 'utf8');
      fs.renameSync(tmp, this.filePath);
    } catch (err) {
      console.error('[Hesba WhatsApp] queue persist failed:', err);
    }
  }

  list(limit = 100): WhatsappQueuedMessage[] {
    return this.messages.slice(0, Math.max(1, Math.min(MAX_MESSAGES, limit)));
  }

  enqueue(input: {
    to: string;
    body: string;
    templateName?: string;
  }): WhatsappQueuedMessage {
    const now = new Date().toISOString();
    const msg: WhatsappQueuedMessage = {
      id: `wa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      toE164: normalizeE164(input.to),
      body: String(input.body || '').slice(0, MAX_BODY_CHARS),
      templateName: input.templateName?.trim() || undefined,
      status: whatsappProviderConfigured() ? 'queued' : 'awaiting_provider',
      attempts: 0,
      lastError: '',
      providerMessageId: '',
      createdAtIso: now,
      updatedAtIso: now,
    };
    if (this.messages.length >= MAX_MESSAGES) {
      this.messages = this.messages.slice(-(MAX_MESSAGES - 1));
    }
    this.messages.unshift(msg);
    this.save();
    return msg;
  }

  async processPending(env: NodeJS.ProcessEnv = process.env): Promise<number> {
    if (!whatsappProviderConfigured(env)) return 0;
    const token = String(env.WHATSAPP_PROVIDER_TOKEN || '').trim();
    const phoneId = String(env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    let sent = 0;
    for (const msg of this.messages) {
      if (msg.status !== 'queued' && msg.status !== 'awaiting_provider') continue;
      if (msg.attempts >= MAX_ATTEMPTS) continue;
      msg.attempts += 1;
      msg.updatedAtIso = new Date().toISOString();
      try {
        const res = await fetch(
          `https://graph.facebook.com/v21.0/${phoneId}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: msg.toE164,
              type: 'text',
              text: { body: msg.body },
            }),
          }
        );
        if (!res.ok) {
          const detail = (await res.text().catch(() => '')).slice(0, 200);
          throw new Error(`HTTP ${res.status} ${detail}`.trim());
        }
        const data = (await res.json().catch(() => null)) as {
          messages?: Array<{ id?: string }>;
        } | null;
        msg.providerMessageId = data?.messages?.[0]?.id || '';
        msg.status = 'sent';
        msg.lastError = '';
        sent += 1;
      } catch (err) {
        msg.lastError = err instanceof Error ? err.message : String(err);
        if (msg.attempts >= MAX_ATTEMPTS) msg.status = 'failed';
      }
      msg.updatedAtIso = new Date().toISOString();
    }
    this.save();
    return sent;
  }
}
