const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return toHex(new Uint8Array(digest));
}

export function randomToken(byteLength = 32) {
  return toHex(crypto.getRandomValues(new Uint8Array(byteLength)));
}
