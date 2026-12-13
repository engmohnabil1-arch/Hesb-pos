// SECURITY (audit LIC-KEY-ROTATION): owner renewed the Ed25519 signing key; only its
// public half is pinned here. Licenses signed by the retired key now fail verification.
// Owner signing-key resolution (Phase 7 extraction from server.ts).
// Resolves the Ed25519 licence-signing key from the environment first, then
// the local vault file; reports signing status; injects the public key (and
// the per-boot hardware token) into served HTML; and persists a locally
// generated key with 0600 permissions. Behaviour is identical to the inline
// originals; the base directory and hardware token are constructor args the
// originals closed over.

import fs from 'node:fs';
import path from 'node:path';
import * as ed from '@noble/ed25519';
import { resolveActiveLicensePublicKeyHex } from '../scripts/privateCoreBuilder.ts';

export const DEFAULT_HESBA_PUBLIC_KEY_HEX =
  'f36a99c5affcf056990a05d6dfec1d59fdc00a05949baef6636e9e0afa8bc6da';

export interface OwnerPrivateKeyPayload {
  privateKeyHex: string;
  publicKeyHex: string;
  source: 'env' | 'local_file';
}

export interface SigningKeyStatus {
  signingKeyConfigured: boolean;
  signingKeySource: 'env' | 'local_file' | 'none';
  publicKeyHex: string;
  matchesDefaultPublicKey: boolean;
}

function cleanHexKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^0-9a-f]/g, '');
}

function isUsableKeyHex(hex: string): boolean {
  return hex.length === 64 && !/^0{64}$/.test(hex);
}

export class SigningKeyResolver {
  private readonly baseDir: string;
  private readonly hardwareToken: string;
  readonly localPrivateKeyPath: string;

  constructor(baseDir: string, hardwareToken: string) {
    this.baseDir = baseDir;
    this.hardwareToken = hardwareToken;
    this.localPrivateKeyPath = path.resolve(
      baseDir,
      'developer-vault',
      'hesba-private-key.local.json',
    );
  }

  resolveOwnerPrivateKeyPayload(): OwnerPrivateKeyPayload | null {
    const envHex = cleanHexKey(process.env.HESBA_LICENSE_PRIVATE_KEY_HEX || '');
    if (isUsableKeyHex(envHex)) {
      try {
        const privBytes = Buffer.from(envHex, 'hex');
        const pubHex = Buffer.from(ed.getPublicKey(privBytes)).toString('hex');
        return { privateKeyHex: envHex, publicKeyHex: pubHex, source: 'env' };
      } catch {
        // invalid env key
      }
    }
    if (fs.existsSync(this.localPrivateKeyPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.localPrivateKeyPath, 'utf8')) as {
          privateKeyHex?: unknown;
          publicKeyHex?: unknown;
        };
        const cleanPriv = cleanHexKey(String(parsed.privateKeyHex || ''));
        if (isUsableKeyHex(cleanPriv)) {
          const privBytes = Buffer.from(cleanPriv, 'hex');
          const derivedPub = Buffer.from(ed.getPublicKey(privBytes)).toString('hex');
          return {
            privateKeyHex: cleanPriv,
            publicKeyHex: derivedPub,
            source: 'local_file',
          };
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  getSigningKeyStatus(): SigningKeyStatus {
    const resolved = this.resolveOwnerPrivateKeyPayload();
    const publicKeyHex =
      resolved?.publicKeyHex || resolveActiveLicensePublicKeyHex(this.baseDir);
    return {
      signingKeyConfigured: Boolean(resolved),
      signingKeySource: (resolved?.source || 'none') as SigningKeyStatus['signingKeySource'],
      publicKeyHex,
      matchesDefaultPublicKey: publicKeyHex === DEFAULT_HESBA_PUBLIC_KEY_HEX,
    };
  }

  injectPublicKeyIntoHtml(
    html: string,
    options?: { includeHardwareToken?: boolean },
  ): string {
    const includeHardwareToken = options?.includeHardwareToken !== false;
    const { publicKeyHex } = this.getSigningKeyStatus();
    // SECURITY (audit E-01): public internet HTML visitors only receive the Ed25519
    // verification public key; __HESBA_HW_TOKEN__ is only injected for LAN/loopback or
    // explicit HESBA_ALLOW_REMOTE_HARDWARE=1 deployments.
    const tag = includeHardwareToken
      ? `<script>(function(){try{Object.defineProperty(window,'__HESBA_LICENSE_PUBLIC_KEY__',{value:${JSON.stringify(
          publicKeyHex
        )},writable:false,configurable:false});Object.defineProperty(window,'__HESBA_HW_TOKEN__',{value:${JSON.stringify(
          this.hardwareToken
        )},writable:false,configurable:false});}catch(e){window.__HESBA_LICENSE_PUBLIC_KEY__=${JSON.stringify(publicKeyHex)};window.__HESBA_HW_TOKEN__=${JSON.stringify(this.hardwareToken)};}})();</script>`
      : `<script>(function(){try{Object.defineProperty(window,'__HESBA_LICENSE_PUBLIC_KEY__',{value:${JSON.stringify(
          publicKeyHex
        )},writable:false,configurable:false});}catch(e){window.__HESBA_LICENSE_PUBLIC_KEY__=${JSON.stringify(publicKeyHex)};}})();</script>`;
    if (html.includes('__HESBA_LICENSE_PUBLIC_KEY__')) {
      return html.replace(
        /<script>window\.__HESBA_LICENSE_PUBLIC_KEY__=[^<]*<\/script>/i,
        () => tag,
      );
    }
    if (/<\/head>/i.test(html)) {
      return html.replace(/<\/head>/i, () => `${tag}</head>`);
    }
    return `${tag}\n${html}`;
  }

  persistLocalSigningKeyFile(privateKeyHex: string): {
    privateKeyHex: string;
    publicKeyHex: string;
    source: 'local_file';
  } {
    const privBytes = Buffer.from(privateKeyHex, 'hex');
    const publicKeyHex = Buffer.from(ed.getPublicKey(privBytes)).toString('hex');
    const vaultDir = path.dirname(this.localPrivateKeyPath);
    fs.mkdirSync(vaultDir, { recursive: true });
    const fileContent = JSON.stringify(
      {
        version: 2,
        algorithm: 'Ed25519',
        publicKeyHex,
        privateKeyHex,
        createdAtIso: new Date().toISOString(),
      },
      null,
      2,
    );
    const tmpPath = `${this.localPrivateKeyPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, fileContent, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.localPrivateKeyPath);
    try {
      fs.chmodSync(this.localPrivateKeyPath, 0o600);
    } catch {
      // ignore chmod errors on unsupported fs
    }
    return { privateKeyHex, publicKeyHex, source: 'local_file' };
  }
}
