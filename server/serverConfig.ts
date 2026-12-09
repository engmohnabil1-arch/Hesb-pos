// Server bootstrap configuration: CLI flags, port/host resolution, sync dir, authority console path.
// Extracted verbatim from server.ts (Phase 7, step 19) — same precedence, paths retargeted one level up.
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function parseCliFlag(flagName: string, argv: string[] = process.argv.slice(2)): string | undefined {
  const args = argv;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === flagName && i + 1 < args.length) return args[i + 1];
    if (arg.startsWith(`${flagName}=`)) return arg.slice(flagName.length + 1);
  }
  return undefined;
}

// Owner allowlist lives in server/ownerAllowlist.ts (Phase 7 extraction).
export const IS_PROD = process.env.NODE_ENV === 'production';
const cliPort = Number(parseCliFlag('--port'));
const envPort = Number(process.env.PORT);
const nginxPort = Number(process.env.NGINX_PORT);
const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
export const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : !IS_PROD && Number.isFinite(nginxPort) && envPort === nginxPort
      ? defaultAppPort
      : Number.isFinite(envPort) && envPort > 0
        ? envPort
        : defaultAppPort;
export const HOST = parseCliFlag('--host') || (process.env.HOST || '').trim() || '0.0.0.0';
const RAW_HESBA_SYNC_DIR = (process.env.HESBA_SYNC_DIR || '').trim();
export const HESBA_SYNC_DIR = RAW_HESBA_SYNC_DIR
  ? path.resolve(RAW_HESBA_SYNC_DIR)
  : path.resolve(__dirname, '..', '.hesba-store-sync');

export const AUTHORITY_CONSOLE_PATH = path.resolve(
  __dirname,
  '..',
  'developer-vault',
  'Hesba-Private-Authority.html'
);
