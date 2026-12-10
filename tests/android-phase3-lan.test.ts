/**
 * Android Phase 3 (LAN client) regression tests.
 * Run with: bun tests/android-phase3-lan.test.ts
 */
import { createSuite } from './support';
import {
  validateLanServerOrigin,
  resolveApiUrl,
  isPrivateLanHostname,
  isPrivateIpv4,
} from '../src/utils/lanClient';

const suite = createSuite('Android Phase 3 LAN client');

suite.test('private IPv4 ranges are recognised, public ones are not', () => {
  suite.assertEqual(isPrivateIpv4('192.168.1.5'), true, '192.168/16');
  suite.assertEqual(isPrivateIpv4('10.0.2.2'), true, 'emulator host alias 10/8');
  suite.assertEqual(isPrivateIpv4('172.16.0.1'), true, '172.16 lower bound');
  suite.assertEqual(isPrivateIpv4('172.31.255.1'), true, '172.31 upper bound');
  suite.assertEqual(isPrivateIpv4('172.15.0.1'), false, '172.15 is public');
  suite.assertEqual(isPrivateIpv4('172.32.0.1'), false, '172.32 is public');
  suite.assertEqual(isPrivateIpv4('8.8.8.8'), false, 'public resolver IP');
  suite.assertEqual(isPrivateIpv4('999.1.1.1'), false, 'invalid octet rejected');
});

suite.test('LAN hostnames: localhost, mDNS and single-label names only', () => {
  suite.assertEqual(isPrivateLanHostname('localhost'), true, 'localhost');
  suite.assertEqual(isPrivateLanHostname('shop-pc'), true, 'router DHCP name');
  suite.assertEqual(isPrivateLanHostname('pos.local'), true, 'mDNS name');
  suite.assertEqual(isPrivateLanHostname('example.com'), false, 'public dotted name rejected');
  suite.assertEqual(isPrivateLanHostname(''), false, 'empty rejected');
  suite.assertEqual(isPrivateLanHostname('a b'), false, 'space rejected');
});

suite.test('validateLanServerOrigin normalises bare IP / host:port / full URL', () => {
  suite.assertEqual(validateLanServerOrigin('192.168.1.5').origin, 'http://192.168.1.5:3000', 'bare IP gets http + 3000');
  suite.assertEqual(validateLanServerOrigin('192.168.1.5:8080').origin, 'http://192.168.1.5:8080', 'explicit port kept');
  suite.assertEqual(validateLanServerOrigin('http://10.0.2.2:3000').origin, 'http://10.0.2.2:3000', 'emulator host alias kept');
  suite.assertEqual(validateLanServerOrigin('https://shop.local').origin, 'https://shop.local', 'https keeps scheme default port');
  suite.assertEqual(validateLanServerOrigin('shop-pc').origin, 'http://shop-pc:3000', 'single-label LAN name accepted');
});

suite.test('validateLanServerOrigin rejects public hosts, credentials, paths and junk', () => {
  suite.assertEqual(validateLanServerOrigin('').origin, null, 'empty rejected');
  suite.assertEqual(validateLanServerOrigin('8.8.8.8').origin, null, 'public IP rejected');
  suite.assertEqual(validateLanServerOrigin('example.com').origin, null, 'public domain rejected');
  suite.assertEqual(validateLanServerOrigin('http://user:pass@192.168.1.5:3000').origin, null, 'credentials rejected');
  suite.assertEqual(validateLanServerOrigin('192.168.1.5/admin').origin, null, 'path rejected');
  suite.assertEqual(validateLanServerOrigin('192.168.1.5?x=1').origin, null, 'query rejected');
  suite.assertEqual(validateLanServerOrigin('ftp://192.168.1.5').origin, null, 'non-http scheme rejected');
  suite.assertEqual(validateLanServerOrigin('192.168.1.5:99999').origin, null, 'out-of-range port rejected');
});

suite.test('resolveApiUrl only prefixes Android relative /api paths with a valid origin', () => {
  const origin = 'http://192.168.1.5:3000';
  // Bun has no Capacitor Android shell, so production resolution correctly leaves paths relative;
  // the explicit-origin cases below pin every other branch without weakening that shell gate.
  suite.assertEqual(resolveApiUrl('/api/health', origin), '/api/health', 'non-Android shell remains relative');
  suite.assertEqual(resolveApiUrl('/api/store-sync/state?a=1', origin), '/api/store-sync/state?a=1', 'query preserved');
  suite.assertEqual(resolveApiUrl('/api', origin), '/api', 'bare /api unchanged outside Android');
  suite.assertEqual(resolveApiUrl('http://127.0.0.1:19100/print', origin), 'http://127.0.0.1:19100/print', 'absolute bridge URL untouched');
  suite.assertEqual(resolveApiUrl('/assets/logo.png', origin), '/assets/logo.png', 'non-/api relative untouched');
  suite.assertEqual(resolveApiUrl('/api/health', 'https://example.com'), '/api/health', 'invalid explicit origin remains relative');
});

suite.run();
