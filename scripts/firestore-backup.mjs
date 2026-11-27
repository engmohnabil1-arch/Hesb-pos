#!/usr/bin/env bun
/**
 * Firestore backup / restore for Hesba POS.
 *
 * Auth: uses the Firebase CLI session already on the machine
 * (~/.config/configstore/firebase-tools.json) or GOOGLE_OAUTH_ACCESS_TOKEN.
 * No service-account key file is needed and no secret is written to disk.
 *
 * Usage:
 *   bun scripts/firestore-backup.mjs backup [--out backups]
 *   bun scripts/firestore-backup.mjs restore --from backups/<stamp> --project <id> [--apply]
 *
 * Backup is read-only. Restore is a dry-run unless --apply is passed.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir, platform } from "node:os";

const API = "https://firestore.googleapis.com/v1";
const FIREBASE_CLIENT_ID =
  process.env.FIREBASE_CLIENT_ID || "563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com";
const FIREBASE_CLIENT_SECRET = process.env.FIREBASE_CLIENT_SECRET || "j9iVZfS8kkCEFUPaAeJV0sAi";

// ---------- args ----------
const argv = process.argv.slice(2);
const mode = argv[0] === "restore" ? "restore" : "backup";
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
};

// ---------- project / database defaults from the repo config ----------
function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}
const rc = readJson(".firebaserc");
const fbJson = readJson("firebase.json");
const defaultProject = process.env.FIREBASE_PROJECT || rc?.projects?.default || "";
const defaultDatabase = process.env.FIRESTORE_DATABASE || fbJson?.firestore?.database || "(default)";

const project = String(flag("project", defaultProject));
const database = String(flag("database", defaultDatabase));
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);

if (!project) {
  console.error("No project id. Pass --project <id> or set a default in .firebaserc.");
  process.exit(2);
}

const dbRoot = `projects/${project}/databases/${database}/documents`;

// ---------- auth ----------
function configstorePath() {
  const candidates = [];
  if (process.env.XDG_CONFIG_HOME) candidates.push(join(process.env.XDG_CONFIG_HOME, "configstore", "firebase-tools.json"));
  candidates.push(join(homedir(), ".config", "configstore", "firebase-tools.json"));
  if (platform() === "win32") {
    if (process.env.APPDATA) candidates.push(join(process.env.APPDATA, "configstore", "firebase-tools.json"));
    if (process.env.LOCALAPPDATA) candidates.push(join(process.env.LOCALAPPDATA, "configstore", "firebase-tools.json"));
  }
  return candidates.find((p) => existsSync(p));
}

async function accessToken() {
  const fromEnv = process.env.GOOGLE_OAUTH_ACCESS_TOKEN;
  if (fromEnv) return fromEnv;

  const file = configstorePath();
  if (!file) {
    throw new Error("No Firebase CLI session found. Run `bun x firebase-tools login` or set GOOGLE_OAUTH_ACCESS_TOKEN.");
  }
  const tokens = readJson(file)?.tokens;
  if (!tokens) throw new Error("The Firebase CLI session file has no tokens. Run `firebase login` again.");

  const stillValid = tokens.access_token && Number(tokens.expires_at || 0) - 60_000 > Date.now();
  if (stillValid) return tokens.access_token;
  if (!tokens.refresh_token) throw new Error("Session expired and has no refresh token. Run `firebase login` again.");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: FIREBASE_CLIENT_ID,
      client_secret: FIREBASE_CLIENT_SECRET,
      refresh_token: tokens.refresh_token,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    throw new Error(`Could not refresh the Firebase CLI session (HTTP ${res.status}). Run \`firebase login\` again.`);
  }
  return body.access_token;
}

let TOKEN = "";
async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API}/${path}`, {
    method,
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const msg = json?.error?.message || text.slice(0, 300) || res.statusText;
    throw new Error(`${method} ${path.replace(project, "<project>")} -> HTTP ${res.status}: ${msg}`);
  }
  return json;
}

// ---------- backup ----------
const lastSegment = (p) => String(p).split("/").filter(Boolean).pop();

async function listCollectionIds(parentPath) {
  const ids = [];
  let pageToken;
  do {
    const body = { pageSize: 300, ...(pageToken ? { pageToken } : {}) };
    const out = await api(`${parentPath}:listCollectionIds`, { method: "POST", body });
    ids.push(...(out.collectionIds || []));
    pageToken = out.nextPageToken;
  } while (pageToken);
  return ids;
}

async function listDocuments(collectionPath) {
  const docs = [];
  let pageToken;
  do {
    const qs = new URLSearchParams({ pageSize: "300" });
    if (pageToken) qs.set("pageToken", pageToken);
    const out = await api(`${collectionPath}?${qs}`);
    docs.push(...(out.documents || []));
    pageToken = out.nextPageToken;
  } while (pageToken);
  return docs;
}

async function serverCount(collectionPath) {
  const parent = collectionPath.slice(0, collectionPath.length - lastSegment(collectionPath).length - 1);
  const out = await api(`${parent || dbRoot}:runAggregationQuery`, {
    method: "POST",
    body: {
      structuredAggregationQuery: {
        structuredQuery: { from: [{ collectionId: lastSegment(collectionPath) }], select: {} },
        aggregations: [{ alias: "total", count: {} }],
      },
    },
  });
  const row = out?.[0]?.result?.aggregateFields?.total;
  if (!row) return null;
  return Number(row.integerValue ?? row.doubleValue ?? NaN);
}

async function backup() {
  const outDir = String(flag("out", "backups"));
  const target = join(outDir, stamp);
  const docsDir = join(target, "docs");
  mkdirSync(docsDir, { recursive: true });

  const collections = [];
  let totalDocs = 0;
  const verify = [];

  async function walkCollection(collectionPath) {
    const docs = await listDocuments(collectionPath);
    const rel = collectionPath.replace(`${dbRoot}/`, "").split("/").join("__");
    writeFileSync(join(docsDir, `${rel}.json`), JSON.stringify(docs));
    totalDocs += docs.length;

    let count = null;
    try {
      count = await serverCount(collectionPath);
    } catch (err) {
      verify.push({ path: rel, docs: docs.length, server: null, note: String(err.message).slice(0, 200) });
    }
    if (count !== null) verify.push({ path: rel, docs: docs.length, server: count });
    collections.push({ path: rel, documents: docs.length });

    for (const doc of docs) {
      for (const sub of await listCollectionIds(doc.name)) {
        await walkCollection(`${doc.name}/${sub}`);
      }
    }
  }

  const rootCollections = await listCollectionIds(dbRoot);
  for (const id of rootCollections) await walkCollection(`${dbRoot}/${id}`);

  const manifest = {
    createdAt: new Date().toISOString(),
    project,
    database,
    rootCollections: rootCollections.length,
    documents: totalDocs,
    collections,
    verification: verify,
  };
  writeFileSync(join(target, "manifest.json"), JSON.stringify(manifest, null, 2));

  // integrity: the files on disk must add up to the manifest total
  let onDisk = 0;
  for (const file of readdirSync(docsDir)) {
    onDisk += JSON.parse(readFileSync(join(docsDir, file), "utf8")).length;
  }
  const mismatched = verify.filter((v) => v.server !== null && v.server !== v.docs);

  console.log(`Backup written to ${target}`);
  console.log(`  project  : ${project}`);
  console.log(`  database : ${database}`);
  console.log(`  roots    : ${rootCollections.length}`);
  console.log(`  documents: ${totalDocs} (on disk: ${onDisk})`);
  for (const v of verify) {
    const mark = v.server === null ? "?" : v.server === v.docs ? "ok" : "MISMATCH";
    console.log(`  - ${v.path}: ${v.docs}${v.server === null ? " (server count unavailable)" : ` / server ${v.server}`} [${mark}]`);
  }
  if (onDisk !== totalDocs) {
    console.error("Integrity check failed: files on disk do not match the manifest total.");
    process.exit(1);
  }
  if (mismatched.length) {
    console.error(`Integrity check failed: ${mismatched.length} collection(s) differ from the server count.`);
    process.exit(1);
  }
  console.log("Integrity check passed.");
}

// ---------- restore ----------
async function restore() {
  const from = String(flag("from", join("backups", stamp)));
  const docsDir = join(from, "docs");
  const apply = argv.includes("--apply");
  if (!existsSync(docsDir)) {
    console.error(`No backup found at ${from} (missing docs/).`);
    process.exit(2);
  }
  if (!fbJson?.firestore?.database && database === "(default)") {
    if (!argv.includes("--project")) {
      console.error("Refusing to restore without an explicit --project.");
      process.exit(2);
    }
  }

  const files = readdirSync(docsDir).filter((f) => f.endsWith(".json"));
  let planned = 0;
  const writes = [];
  for (const file of files) {
    const docs = JSON.parse(readFileSync(join(docsDir, file), "utf8"));
    for (const doc of docs) {
      const name = doc.name.replace(/^projects\/[^/]+\/databases\/[^/]+\//, `projects/${project}/databases/${database}/`);
      writes.push({ update: { name, fields: doc.fields || {} } });
      planned += 1;
    }
  }

  console.log(`Restore plan: ${planned} document(s) from ${from} -> ${project} / ${database}`);
  if (!apply) {
    console.log("Dry run. Nothing was written. Re-run with --apply to write.");
    return;
  }

  const BATCH = 400;
  let written = 0;
  for (let i = 0; i < writes.length; i += BATCH) {
    const chunk = writes.slice(i, i + BATCH);
    await api(`${dbRoot}:commit`, { method: "POST", body: { writes: chunk } });
    written += chunk.length;
    console.log(`  written ${written}/${planned}`);
  }
  console.log(`Restore complete: ${written} document(s).`);
}

// ---------- main ----------
try {
  TOKEN = await accessToken();
  if (mode === "backup") await backup();
  else await restore();
} catch (err) {
  console.error(String(err?.message || err));
  process.exit(1);
}
