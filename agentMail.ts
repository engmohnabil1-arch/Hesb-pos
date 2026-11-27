import express from 'express';
import type { Request, Response, Router } from 'express';
import { AgentMailClient } from 'agentmail';
import { Webhook } from 'svix';

// =============================================================================
// AGENT MAILBOX BRIDGE (AgentMail) — the Hesba agent keeps its own email inbox,
// sends messages from it, and answers replies delivered to the signed webhook.
// Secrets are read from the environment only: AGENTMAIL_API_KEY and
// AGENTMAIL_WEBHOOK_SECRET (declared empty in .env.example).
// =============================================================================

const AGENT_INBOX_CLIENT_ID = 'hesba-agent-inbox-v1';
const AGENT_INBOX_DISPLAY_NAME = 'Hesba Agent';
const SEEN_EVENTS_LIMIT = 256;

export const AGENT_MAIL_WEBHOOK_PATH = '/api/agentmail/webhook';

export interface AgentMailInbox {
  inboxId: string;
  email: string;
}

export interface AgentMailSendInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

interface AgentMailWebhookMessage {
  inbox_id?: string;
  thread_id?: string;
  message_id?: string;
  from?: string;
  to?: string[];
  subject?: string;
  text?: string;
  preview?: string;
}

interface AgentMailWebhookEvent {
  event_type?: string;
  event_id?: string;
  message?: AgentMailWebhookMessage;
  thread?: { message_count?: number; subject?: string };
}

let cachedClient: AgentMailClient | null = null;
let cachedClientApiKey = '';
let cachedInbox: AgentMailInbox | null = null;
const seenEventIds = new Set<string>();

function readAgentMailApiKey(): string {
  return (process.env.AGENTMAIL_API_KEY || '').trim();
}

function readWebhookSecret(): string {
  return (process.env.AGENTMAIL_WEBHOOK_SECRET || '').trim();
}

export function isAgentMailConfigured(): boolean {
  return Boolean(readAgentMailApiKey());
}

export function isAgentMailWebhookConfigured(): boolean {
  return Boolean(readWebhookSecret());
}

function getAgentMailClient(): AgentMailClient {
  const apiKey = readAgentMailApiKey();
  if (!apiKey) throw new Error('AGENTMAIL_API_KEY is not configured');
  if (!cachedClient || cachedClientApiKey !== apiKey) {
    cachedClient = new AgentMailClient({ apiKey });
    cachedClientApiKey = apiKey;
    cachedInbox = null;
  }
  return cachedClient;
}

/**
 * Resolves the agent inbox, creating it on first use. clientId makes the create
 * call idempotent, so a restart or a retry never opens a second inbox.
 */
export async function ensureAgentMailInbox(): Promise<AgentMailInbox> {
  if (cachedInbox) return cachedInbox;
  const inbox = await getAgentMailClient().inboxes.create({
    clientId: AGENT_INBOX_CLIENT_ID,
    displayName: AGENT_INBOX_DISPLAY_NAME,
  });
  cachedInbox = { inboxId: inbox.inboxId, email: inbox.email };
  return cachedInbox;
}

export async function sendAgentMail(input: AgentMailSendInput): Promise<{
  inboxId: string;
  messageId: string;
  threadId: string;
}> {
  const inbox = await ensureAgentMailInbox();
  const sent = await getAgentMailClient().inboxes.messages.send(inbox.inboxId, {
    to: input.to,
    subject: input.subject,
    text: input.text,
    ...(input.html ? { html: input.html } : {}),
  });
  return { inboxId: inbox.inboxId, messageId: sent.messageId, threadId: sent.threadId };
}

export async function replyToAgentMailMessage(
  inboxId: string,
  messageId: string,
  text: string
): Promise<{ messageId: string; threadId: string }> {
  const sent = await getAgentMailClient().inboxes.messages.reply(inboxId, messageId, { text });
  return { messageId: sent.messageId, threadId: sent.threadId };
}

function buildAcknowledgement(message: AgentMailWebhookMessage): string {
  const subject = (message.subject || '').trim() || 'رسالتك';
  const preview = (message.text || message.preview || '').trim().slice(0, 400);
  return [
    'مرحبًا،',
    '',
    `استلمنا رسالتك بخصوص «${subject}» وتم تسجيلها في صندوق بريد حسبة.`,
    ...(preview ? [`ملخص ما وصلنا: ${preview}`, ''] : ['']),
    'سيتواصل معك فريق حسبة في أقرب وقت. هذه رسالة تأكيد تلقائية.',
    '',
    '---',
    'Hello,',
    `We received your message about "${subject}" and logged it for the Hesba team.`,
    'A member of the team will reply shortly. This is an automatic acknowledgement.',
    '',
    'Hesba POS & ERP',
  ].join('\n');
}

async function handleMessageReceived(event: AgentMailWebhookEvent): Promise<void> {
  const message = event.message;
  if (!message?.inbox_id || !message.message_id) return;
  // Only acknowledge the opening message of a thread so two auto-responders
  // cannot start a reply loop.
  if ((event.thread?.message_count ?? 1) > 1) return;
  await replyToAgentMailMessage(message.inbox_id, message.message_id, buildAcknowledgement(message));
  console.log(
    `[Hesba AgentMail] acknowledged ${message.message_id} from ${message.from || 'unknown sender'}`
  );
}

/**
 * Signed webhook receiver. Mount it before express.json(): the Svix signature
 * covers the exact request bytes, so the body must stay raw.
 */
export function createAgentMailWebhookRouter(): Router {
  const router = express.Router();

  router.post(
    '/',
    express.raw({ type: 'application/json', limit: '2mb' }),
    (req: Request, res: Response) => {
      const secret = readWebhookSecret();
      if (!secret) {
        res.status(503).json({
          ok: false,
          code: 'AGENTMAIL_WEBHOOK_SECRET_MISSING',
          error: 'مفتاح التحقق AGENTMAIL_WEBHOOK_SECRET غير مهيأ في متغيرات الخادم.',
        });
        return;
      }

      const rawBody = Buffer.isBuffer(req.body)
        ? req.body.toString('utf8')
        : typeof req.body === 'string'
          ? req.body
          : '';
      if (!rawBody) {
        res.status(400).json({ ok: false, code: 'EMPTY_PAYLOAD', error: 'Empty webhook body.' });
        return;
      }

      let event: AgentMailWebhookEvent;
      try {
        // verify() throws unless the delivery carries a signature made with our secret.
        new Webhook(secret).verify(rawBody, {
          'svix-id': String(req.get('svix-id') || ''),
          'svix-timestamp': String(req.get('svix-timestamp') || ''),
          'svix-signature': String(req.get('svix-signature') || ''),
        });
        event = JSON.parse(rawBody) as AgentMailWebhookEvent;
      } catch {
        res.status(400).json({
          ok: false,
          code: 'WEBHOOK_SIGNATURE_INVALID',
          error: 'توقيع الويب هوك غير صالح. تم رفض الطلب.',
        });
        return;
      }

      // Delivery is at least once: the same event_id can arrive on retries.
      const eventId = String(event.event_id || '').trim();
      if (eventId && seenEventIds.has(eventId)) {
        res.status(200).json({ ok: true, duplicate: true });
        return;
      }
      if (eventId) {
        seenEventIds.add(eventId);
        if (seenEventIds.size > SEEN_EVENTS_LIMIT) {
          const oldest = seenEventIds.values().next().value;
          if (oldest) seenEventIds.delete(oldest);
        }
      }

      // Acknowledge within AgentMail's 15s delivery window, then act on the event.
      res.status(200).json({ ok: true, received: true, eventType: event.event_type || null });

      if (event.event_type === 'message.received') {
        void handleMessageReceived(event).catch((err) => {
          console.error('[Hesba AgentMail] failed to answer received message:', err);
        });
      }
    }
  );

  return router;
}
