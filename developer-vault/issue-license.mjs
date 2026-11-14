#!/usr/bin/env node
/**
 * HESBA POS — PRIVATE OFFLINE ED25519 LICENSE & UNLOCK AUTHORITY (CLI)
 * ---------------------------------------------------------------------
 * Strictly for Developer / Architect use (kept outside src/, public/, dist/).
 * Usage:
 *   node developer-vault/issue-license.mjs issue --serial HSB-XXXX-XXXX --activity RST --days 365 --name "Store Name" --out ./client.hesbalic
 *   node developer-vault/issue-license.mjs unlock --serial HSB-XXXX-XXXX --days 7
 *   node developer-vault/issue-license.mjs verify --token "HSB2...." --serial HSB-XXXX-XXXX
 */

import fs from 'fs';
import path from 'path';
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';

ed.hashes.sha512 = sha512;

const KEY_FILE = path.resolve(process.cwd(), 'developer-vault', 'hesba-private-key.local.json');

const VALID_ACTIVITIES = new Set([
  'RST', 'CAF', 'SWT', 'MIL', 'MKT', 'FAS',
  'GYM', 'ELC', 'BKS', 'PRF', 'VEG', 'SLN',
]);

function toBase64Url(bytes) {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  return new Uint8Array(Buffer.from(b64 + pad, 'base64'));
}

function hexToBytes(hex) {
  const clean = hex.trim().toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function loadKeys() {
  if (!fs.existsSync(KEY_FILE)) {
    console.error(`Missing private key file: ${KEY_FILE}`);
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8'));
  return {
    privateKey: hexToBytes(data.privateKeyHex),
    publicKey: hexToBytes(data.publicKeyHex),
    publicKeyHex: data.publicKeyHex,
  };
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[k] = next;
        i++;
      } else {
        args[k] = 'true';
      }
    } else {
      args._.push(a);
    }
  }
  return args;
}

function computeExpiryIso(daysArg) {
  if (!daysArg || daysArg.toUpperCase() === 'LIFETIME' || daysArg === '0') {
    return null;
  }
  const days = parseInt(daysArg, 10);
  if (!Number.isFinite(days) || days <= 0) {
    throw new Error('Invalid --days value');
  }
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function signLicenseToken({
  privateKeyHex,
  deviceSerial,
  activityCode,
  expiresAtIso = null,
  customerName = '',
}) {
  const cleanSerial = String(deviceSerial || '').trim().toUpperCase();
  const cleanAct = String(activityCode || 'RST').trim().toUpperCase();
  if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleanSerial)) {
    throw new Error(`Invalid Device Serial format: ${cleanSerial}`);
  }
  if (!VALID_ACTIVITIES.has(cleanAct)) {
    throw new Error(`Unsupported activity code: ${cleanAct}`);
  }

  const licId = `LIC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const payload = {
    v: 2,
    id: licId,
    ser: cleanSerial,
    act: cleanAct,
    exp: expiresAtIso || null,
    iat: new Date().toISOString().slice(0, 10),
    ...(customerName ? { name: customerName.trim().slice(0, 80) } : {}),
  };

  const payloadB64u = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const msgBytes = new TextEncoder().encode(`HESBA_LIC_V2|${payloadB64u}`);
  const sig = ed.sign(msgBytes, hexToBytes(privateKeyHex));
  const sigB64u = toBase64Url(sig);
  return {
    token: `HSB2.${payloadB64u}.${sigB64u}`,
    payload,
  };
}

export function signUnlockToken({
  privateKeyHex,
  deviceSerial,
  validDays = 7,
}) {
  const cleanSerial = String(deviceSerial || '').trim().toUpperCase();
  if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleanSerial)) {
    throw new Error(`Invalid Device Serial format: ${cleanSerial}`);
  }
  const expIso = computeExpiryIso(String(validDays));
  const payload = {
    v: 2,
    type: 'unlock',
    ser: cleanSerial,
    exp: expIso,
    nonce: Math.random().toString(36).slice(2, 8).toUpperCase(),
  };
  const payloadB64u = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const msgBytes = new TextEncoder().encode(`HESBA_UNLOCK_V2|${payloadB64u}`);
  const sig = ed.sign(msgBytes, hexToBytes(privateKeyHex));
  return {
    token: `HSB2U.${payloadB64u}.${toBase64Url(sig)}`,
    payload,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv);
  const cmd = args._[0] || 'help';
  const keys = loadKeys();

  if (cmd === 'issue') {
    const expIso = args.exp || computeExpiryIso(args.days || '365');
    const privHex = Buffer.from(keys.privateKey).toString('hex');
    const result = signLicenseToken({
      privateKeyHex: privHex,
      deviceSerial: args.serial,
      activityCode: args.activity || 'RST',
      expiresAtIso: expIso,
      customerName: args.name || '',
    });

    if (args.out) {
      const fileObj = {
        format: 'HESBA_SIGNED_LICENSE_V2',
        token: result.token,
        deviceSerial: result.payload.ser,
        activityCode: result.payload.act,
        expiresAt: result.payload.exp,
        issuedAt: result.payload.iat,
      };
      fs.writeFileSync(path.resolve(args.out), JSON.stringify(fileObj, null, 2), 'utf8');
      console.log(`Saved .hesbalic file -> ${path.resolve(args.out)}`);
    }
    console.log(JSON.stringify(result, null, 2));
  } else if (cmd === 'unlock') {
    const privHex = Buffer.from(keys.privateKey).toString('hex');
    const res = signUnlockToken({
      privateKeyHex: privHex,
      deviceSerial: args.serial,
      validDays: parseInt(args.days || '7', 10),
    });
    console.log(JSON.stringify(res, null, 2));
  } else if (cmd === 'verify') {
    const token = String(args.token || '').trim();
    const parts = token.split('.');
    if (parts.length !== 3 || (parts[0] !== 'HSB2' && parts[0] !== 'HSB2U')) {
      console.error('Invalid token format');
      process.exit(1);
    }
    const prefix = parts[0] === 'HSB2U' ? 'HESBA_UNLOCK_V2|' : 'HESBA_LIC_V2|';
    const msgBytes = new TextEncoder().encode(prefix + parts[1]);
    const sigBytes = fromBase64Url(parts[2]);
    const valid = ed.verify(sigBytes, msgBytes, keys.publicKey);
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[1])));
    const serialOk = !args.serial || payload.ser === String(args.serial).trim().toUpperCase();
    console.log(JSON.stringify({ valid: valid && serialOk, signatureValid: valid, serialOk, payload }, null, 2));
  } else {
    console.log('Commands: issue | unlock | verify');
  }
}
