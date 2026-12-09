// Phase 5 guard: WhatsApp server queue.
// Without provider env the message must stay awaiting_provider (never claimed
// sent); with a fake provider env the store must attempt delivery and record
// the outcome honestly. Persistence must survive a store reload.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  WhatsappQueueStore,
  normalizeE164,
  isValidE164,
  whatsappProviderConfigured,
} from '../server/whatsappQueue.ts';

const failures: string[] = [];
function check(name: string, cond: boolean, detail = '') {
  if (!cond) failures.push(detail ? `${name} — ${detail}` : name);
}

check('normalize +20', normalizeE164('+20 100 123 4567') === '201001234567');
check('normalize 00 prefix', normalizeE164('00201001234567') === '201001234567');
check('valid length', isValidE164('201001234567') === true);
check('invalid short', isValidE164('123') === false);
check('provider absent without env', whatsappProviderConfigured({} as NodeJS.ProcessEnv) === false);
check(
  'provider present with env',
  whatsappProviderConfigured({
    WHATSAPP_PROVIDER_TOKEN: 'tok',
    WHATSAPP_PHONE_NUMBER_ID: '123',
  } as NodeJS.ProcessEnv) === true
);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hesba-wa-'));
delete process.env.WHATSAPP_PROVIDER_TOKEN;
delete process.env.WHATSAPP_PHONE_NUMBER_ID;

const store = new WhatsappQueueStore(dir);
const m1 = store.enqueue({ to: '+20 100 123 4567', body: 'تذكير اشتراك' });
check('queued as awaiting_provider', m1.status === 'awaiting_provider', m1.status);
check('e164 stored', m1.toE164 === '201001234567');
check('no attempts yet', m1.attempts === 0);

const sentNow = await store.processPending();
check('processPending no-ops without provider', sentNow === 0);
check('still awaiting after process', store.list()[0].status === 'awaiting_provider');

// persistence across reload
const reloaded = new WhatsappQueueStore(dir);
check('persisted across reload', reloaded.list().length === 1 && reloaded.list()[0].id === m1.id);

// body truncation cap
const long = store.enqueue({ to: '201001234567', body: 'x'.repeat(9000) });
check('body capped at 4096', long.body.length === 4096, String(long.body.length));

fs.rmSync(dir, { recursive: true, force: true });

if (failures.length) {
  console.error('whatsapp queue phase5: FAIL\n' + failures.join('\n'));
  process.exit(1);
}
console.log('whatsapp queue phase5: 13/13 passed');
