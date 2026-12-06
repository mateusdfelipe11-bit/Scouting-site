/**
 * UUIDv7 (RFC 9562): 48 bits de timestamp em ms + versão + 74 bits aleatórios.
 * Dentro do mesmo milissegundo, o campo aleatório é incrementado, garantindo
 * ordem crescente por dispositivo mesmo se o relógio voltar.
 */
let lastMs = -1;
let lastRandom = new Uint8Array(10);

export function uuidv7(now: number = Date.now()): string {
  if (now > lastMs) {
    lastMs = now;
    lastRandom = crypto.getRandomValues(new Uint8Array(10));
    lastRandom[0]! &= 0x07; // folga para os incrementos
  } else {
    for (let i = lastRandom.length - 1; i >= 0; i--) {
      lastRandom[i] = (lastRandom[i]! + 1) & 0xff;
      if (lastRandom[i] !== 0) break;
    }
  }

  const bytes = new Uint8Array(16);
  let ms = lastMs;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  // rand_a (12 bits) e rand_b (62 bits) a partir do contador de 80 bits.
  const r = lastRandom;
  bytes[6] = 0x70 | (r[0]! & 0x0f);
  bytes[7] = r[1]!;
  bytes[8] = 0x80 | (r[2]! & 0x3f);
  bytes.set(r.subarray(3), 9);

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuidV7(value: unknown): value is string {
  return typeof value === 'string' && UUID_V7.test(value);
}
