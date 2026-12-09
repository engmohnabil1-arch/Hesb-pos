// Hardware LAN validation (Phase 7 extraction from server.ts).
// Pure logic: parses and allowlists a LAN target for printer / biometric /
// gate probes. No socket or request handling lives here, so the rules are
// unit-testable without a running server.
import net from 'node:net';

export function isPrivateRfc1918Ipv4(octets: number[]): boolean {
  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export type HardwareLanTarget =
  | { ok: true; ip: string; port: number }
  | { ok: false; error: string };

export function validateHardwareLanTarget(
  rawIp: unknown,
  rawPort: unknown,
  defaultPort: number,
  allowedPorts: readonly number[]
): HardwareLanTarget {
  const ip = String(rawIp || '').trim();
  if (!net.isIPv4(ip)) {
    return { ok: false, error: 'Invalid IPv4 address' };
  }
  const octets = ip.split('.').map((o) => Number(o));
  if (
    octets.length !== 4 ||
    octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)
  ) {
    return { ok: false, error: 'Malformed IPv4 octets' };
  }
  if (!isPrivateRfc1918Ipv4(octets)) {
    return { ok: false, error: 'Only private LAN IPv4 addresses (10.x, 172.16-31.x, 192.168.x) are permitted' };
  }
  const parsedPort = rawPort === undefined || rawPort === null || rawPort === ''
    ? defaultPort
    : Number(rawPort);
  if (!Number.isInteger(parsedPort) || !allowedPorts.includes(parsedPort)) {
    return { ok: false, error: 'Port is not in the hardware device allowlist' };
  }
  return { ok: true, ip, port: parsedPort };
}
