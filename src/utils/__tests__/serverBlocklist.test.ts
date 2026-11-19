import { describe, it, expect } from 'vitest';
import {
  isBlockedPath,
  normalizeRequestPath,
  blockReason,
  SECURITY_HEADERS,
} from '../serverBlocklist';

describe('the path normalisation', () => {
  it('decodes the encoded traversal', () => {
    expect(normalizeRequestPath('/%2e%2e%2f.env')).not.toContain('..');
  });

  it('decodes the double encoded traversal', () => {
    expect(normalizeRequestPath('/%252e%252e%252f.env')).not.toContain('..');
  });

  it('strips the query and the fragment', () => {
    expect(normalizeRequestPath('/index.html?x=1#y')).toBe('/index.html');
  });

  it('collapses the duplicate slashes', () => {
    expect(normalizeRequestPath('//private-vault//x')).toBe('/private-vault/x');
  });

  it('lowercases the path', () => {
    expect(normalizeRequestPath('/PRIVATE-VAULT/x')).toBe('/private-vault/x');
  });
});

describe('the blocklist', () => {
  it('lets the app through', () => {
    expect(isBlockedPath('/')).toBe(false);
    expect(isBlockedPath('/index.html')).toBe(false);
    expect(isBlockedPath('/assets/index-abc.js')).toBe(false);
    expect(isBlockedPath('/erp-core.html', { isProd: false })).toBe(false);
  });

  it('blocks the private directories', () => {
    expect(isBlockedPath('/private-vault/erp-dist/erp-core.html')).toBe(true);
    expect(isBlockedPath('/developer-vault/authority-core.ts')).toBe(true);
    expect(isBlockedPath('/scripts/ci/install-ci.mjs')).toBe(true);
    expect(isBlockedPath('/bench/emulator/firewall.json')).toBe(true);
    expect(isBlockedPath('/node_modules/react/index.js')).toBe(true);
  });

  it('blocks the environment and the config', () => {
    expect(isBlockedPath('/.env')).toBe(true);
    expect(isBlockedPath('/.env.local')).toBe(true);
    expect(isBlockedPath('/firebase-applet-config.json')).toBe(true);
    expect(isBlockedPath('/tsconfig.json')).toBe(true);
    expect(isBlockedPath('/bun.lock')).toBe(true);
  });

  it('blocks the source maps', () => {
    expect(isBlockedPath('/assets/index-abc.js.map')).toBe(true);
    expect(isBlockedPath('/assets/style-abc.css.map')).toBe(true);
  });

  it('blocks the licence and key material', () => {
    expect(isBlockedPath('/assets/hesba-core-tpl.bin')).toBe(true);
    expect(isBlockedPath('/secrets/server.hesbalic')).toBe(true);
    expect(isBlockedPath('/secrets/server.pem')).toBe(true);
    expect(isBlockedPath('/secrets/server.p12')).toBe(true);
    expect(isBlockedPath('/secrets/id_rsa')).toBe(true);
  });

  it('blocks the archives that may hold the source', () => {
    expect(isBlockedPath('/backup/public.zip')).toBe(true);
    expect(isBlockedPath('/backup/source.tar.gz')).toBe(true);
  });

  it('blocks the editor leftovers', () => {
    expect(isBlockedPath('/src/App.tsx.bak')).toBe(true);
    expect(isBlockedPath('/src/App.tsx~')).toBe(true);
    expect(isBlockedPath('/src/App.tsx.orig')).toBe(true);
  });

  it('catches the encoded bypasses', () => {
    expect(isBlockedPath('/%2e%2e%2fprivate-vault/x')).toBe(true);
    expect(isBlockedPath('/%252e%252e%252fprivate-vault/x')).toBe(true);
    expect(isBlockedPath('/PRIVATE-VAULT/x')).toBe(true);
    expect(isBlockedPath('//private-vault//x')).toBe(true);
    expect(isBlockedPath('/private-vault?x=1')).toBe(true);
  });

  it('does not block a path that merely starts with the same letters', () => {
    expect(isBlockedPath('/private-vaulting/x')).toBe(false);
    expect(isBlockedPath('/scriptsx/index.js')).toBe(false);
    expect(isBlockedPath('/envelope.html')).toBe(false);
  });

  it('blocks the production only paths in production', () => {
    expect(isBlockedPath('/src/drive-sync/OwnerDriveSyncApp.tsx', { isProd: true })).toBe(true);
    expect(isBlockedPath('/src/drive-sync/OwnerDriveSyncApp.tsx', { isProd: false })).toBe(false);
    expect(isBlockedPath('/owner-drive-sync.html', { isProd: true })).toBe(true);
    expect(isBlockedPath('/preview-erp', { isProd: true })).toBe(true);
    expect(isBlockedPath('/erp-core.html', { isProd: true })).toBe(true);
  });

  it('gives a reason', () => {
    expect(blockReason('/private-vault/x')).toBe('blocked prefix');
    expect(blockReason('/.env')).toBe('blocked exact path');
    expect(blockReason('/index.html')).toBeNull();
  });
});

describe('the security headers', () => {
  it('stops the mime sniffing', () => {
    expect(SECURITY_HEADERS['X-Content-Type-Options']).toBe('nosniff');
  });

  it('stops the framing', () => {
    expect(SECURITY_HEADERS['X-Frame-Options']).toBe('SAMEORIGIN');
  });

  it('does not leak the referrer', () => {
    expect(SECURITY_HEADERS['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('locks the dangerous device APIs', () => {
    expect(SECURITY_HEADERS['Permissions-Policy']).toContain('microphone=()');
  });
});
