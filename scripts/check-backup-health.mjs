#!/usr/bin/env bun
/**
 * Backup health check.
 *
 * Fails (exit 1) when the newest snapshot is missing, unreadable, empty, or older than
 * `--max-age-hours`. When AGENTMAIL_API_KEY and AGENTMAIL_ALERT_TO (or --alert-to) are
 * set, the owner also gets an email, so a silently broken nightly job is noticed.
 *
 * Usage:
 *   bun scripts/check-backup-health.mjs
 *   bun scripts/check-backup-health.mjs --out backups --max-age-hours 36
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cliFlag } from "./lib/firebase-rest.mjs";

const STAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}$/;

const outDir = String(cliFlag("out", "backups"));
const maxAgeHours = Number(cliFlag("max-age-hours", 36));
const alertTo = String(cliFlag("alert-to", process.env.AGENTMAIL_ALERT_TO || "")).trim();
const agentMailKey = (process.env.AGENTMAIL_API_KEY || "").trim();

const stampToMs = (stamp) => Date.parse(`${stamp.slice(0, 10)}T${stamp.slice(11)}Z`);

function inspect() {
  const problems = [];
  const stamps = existsSync(outDir)
    ? readdirSync(outDir)
        .filter((name) => STAMP_PATTERN.test(name))
        .sort()
    : [];
  if (stamps.length === 0) {
    return { problems: [`لا توجد أي نسخة احتياطية في ${outDir}`], stamps, latest: null, manifest: null };
  }

  const latest = stamps[stamps.length - 1];
  const manifestPath = join(outDir, latest, "manifest.json");
  let manifest = null;
  if (!existsSync(manifestPath)) {
    problems.push(`النسخة ${latest} بدون manifest.json`);
  } else {
    try {
      manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    } catch {
      problems.push(`manifest.json في ${latest} غير مقروء`);
    }
  }

  const createdMs = manifest?.createdAt ? Date.parse(manifest.createdAt) : stampToMs(latest);
  const ageHours = (Date.now() - createdMs) / 3_600_000;
  if (Number.isFinite(maxAgeHours) && Number.isFinite(ageHours) && ageHours > maxAgeHours) {
    problems.push(`آخر نسخة عمرها ${ageHours.toFixed(1)} ساعة (الحد ${maxAgeHours})`);
  }
  if (manifest && Number(manifest.documents) === 0) {
    problems.push(`النسخة ${latest} فيها 0 مستند`);
  }
  if (manifest && manifest.encrypted !== true) {
    problems.push(`النسخة ${latest} غير مشفّرة (manifest.encrypted != true)`);
  }

  return { problems, stamps, latest, manifest };
}

async function sendAlert(subject, text) {
  if (!agentMailKey || !alertTo) {
    console.error(
      "لم يتم إرسال بريد: اضبط AGENTMAIL_API_KEY و AGENTMAIL_ALERT_TO (أو --alert-to) لتفعيل التنبيه."
    );
    return false;
  }
  const { AgentMailClient } = await import("agentmail");
  const client = new AgentMailClient({ apiKey: agentMailKey });
  const inbox = await client.inboxes.create({
    clientId: "hesba-agent-inbox-v1",
    displayName: "Hesba Agent",
  });
  await client.inboxes.messages.send(inbox.inboxId, { to: alertTo, subject, text });
  console.log(`تم إرسال تنبيه إلى ${alertTo}.`);
  return true;
}

const { problems, stamps, latest, manifest } = inspect();
console.log(`Backup health: ${outDir}`);
console.log(`  snapshots: ${stamps.length}${latest ? ` (latest ${latest})` : ""}`);
if (manifest) console.log(`  documents: ${manifest.documents} · encrypted: ${manifest.encrypted === true}`);

if (problems.length === 0) {
  console.log("Backup health: ok");
  process.exit(0);
}

console.error("\nBackup health: FAILED");
for (const problem of problems) console.error(`  - ${problem}`);
try {
  await sendAlert(
    "Hesba POS: النسخ الاحتياطي محتاج تدخل",
    ["فحص النسخ الاحتياطي فشل في hesba-pos:", ...problems.map((p) => `- ${p}`), "", `المجلد: ${outDir}`].join(
      "\n"
    )
  );
} catch (err) {
  console.error(`تعذّر إرسال التنبيه: ${err instanceof Error ? err.message : String(err)}`);
}
process.exit(1);
