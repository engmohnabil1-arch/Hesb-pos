/**
 * Shared Firestore REST helpers for the maintenance scripts (backup, retention).
 *
 * Auth reuses the Firebase CLI session already on the machine
 * (~/.config/configstore/firebase-tools.json) or GOOGLE_OAUTH_ACCESS_TOKEN.
 * No service-account key is created and no secret is written to disk.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir, platform } from "node:os";

const API = "https://firestore.googleapis.com/v1";
const EMULATOR_HOST = (process.env.FIRESTORE_EMULATOR_HOST || "").trim();

// Public OAuth client that ships inside firebase-tools; used only to refresh the
// CLI session's access token. It is not a project secret.
const FIREBASE_CLIENT_ID =
  process.env.FIREBASE_CLIENT_ID ||
  "563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com";
const FIREBASE_CLIENT_SECRET =
  process.env.FIREBASE_CLIENT_SECRET || "j9iVZfS8kkCEFUPaAeJV0sAi";

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function configstorePath() {
  const candidates = [];
  if (process.env.XDG_CONFIG_HOME) {
    candidates.push(join(process.env.XDG_CONFIG_HOME, "configstore", "firebase-tools.json"));
  }
  candidates.push(join(homedir(), ".config", "configstore", "firebase-tools.json"));
  if (platform() === "win32") {
    if (process.env.APPDATA) candidates.push(join(process.env.APPDATA, "configstore", "firebase-tools.json"));
    if (process.env.LOCALAPPDATA) candidates.push(join(process.env.LOCALAPPDATA, "configstore", "firebase-tools.json"));
  }
  return candidates.find((p) => existsSync(p));
}

export async function accessToken() {
  const fromEnv = process.env.GOOGLE_OAUTH_ACCESS_TOKEN;
  if (fromEnv) return fromEnv;

  const file = configstorePath();
  if (!file) {
    throw new Error(
      "No Firebase CLI session found. Run `bun x firebase-tools login` or set GOOGLE_OAUTH_ACCESS_TOKEN."
    );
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
    throw new Error(
      `Could not refresh the Firebase CLI session (HTTP ${res.status}). Run \`firebase login\` again.`
    );
  }
  return body.access_token;
}

/** `--name value` from the command line, `true` for a bare `--name`, else `fallback`. */
export function cliFlag(name, fallback) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf(`--${name}`);
  if (at === -1) return fallback;
  const value = argv[at + 1];
  return value && !value.startsWith("--") ? value : true;
}

/** Project and (possibly named) database: flags first, then env, then the repo config. */
export function resolveTarget() {
  const rc = readJson(".firebaserc");
  const fbJson = readJson("firebase.json");
  return {
    project: String(cliFlag("project", process.env.FIREBASE_PROJECT || rc?.projects?.default || "")),
    database: String(
      cliFlag("database", process.env.FIRESTORE_DATABASE || fbJson?.firestore?.database || "(default)")
    ),
  };
}

/** `projects/<p>/databases/<db>/documents` for the given project/database. */
export function databaseRoot(project, database) {
  return `projects/${project}/databases/${database}/documents`;
}

/** The local emulator's REST base when FIRESTORE_EMULATOR_HOST is set, else production. */
export function firestoreBase() {
  return EMULATOR_HOST ? `http://${EMULATOR_HOST}/v1` : API;
}

/** Authenticated Firestore REST call for one project, reporting HTTP failures briefly. */
export function createApi(project, token) {
  return async function api(path, { method = "GET", body } = {}) {
    const res = await fetch(`${firestoreBase()}/${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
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
  };
}

/**
 * An `api` bound to the CLI session — or to the emulator.
 * The emulator treats `Bearer owner` as an admin caller: without it, metadata calls
 * such as :listCollectionIds are rejected with "Metadata operations require admin
 * authentication" and security rules are applied to every request.
 */
export async function connect(project) {
  return createApi(project, EMULATOR_HOST ? "owner" : await accessToken());
}
