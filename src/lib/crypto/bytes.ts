/**
 * Text ↔ bytes ↔ base64, written out by hand. Hermes (the phone's JavaScript engine) has not always shipped
 * TextDecoder or atob, and the encryption code must behave the same on every platform and in the tests.
 */

/** UTF-8 encoding. Lone surrogates (broken text) become U+FFFD, as browsers do. */
export function utf8Encode(text: string): Uint8Array {
  const bytes: number[] = [];
  for (let index = 0; index < text.length; index++) {
    let code = text.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        index += 1;
      } else {
        code = 0xfffd;
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      code = 0xfffd;
    }
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
  }
  return Uint8Array.from(bytes);
}

/** UTF-8 decoding. Throws on malformed input: decrypted data that is not valid text means something is wrong. */
export function utf8Decode(bytes: Uint8Array): string {
  let text = '';
  let index = 0;
  const continuation = (offset: number) => {
    const byte = bytes[index + offset];
    if (byte === undefined || (byte & 0xc0) !== 0x80) throw new Error('Malformed UTF-8');
    return byte & 0x3f;
  };
  while (index < bytes.length) {
    const lead = bytes[index] ?? 0;
    let code: number;
    let length: number;
    if (lead < 0x80) {
      code = lead;
      length = 1;
    } else if (lead >= 0xc2 && lead < 0xe0) {
      code = ((lead & 0x1f) << 6) | continuation(1);
      length = 2;
    } else if (lead >= 0xe0 && lead < 0xf0) {
      code = ((lead & 0x0f) << 12) | (continuation(1) << 6) | continuation(2);
      if (code < 0x800 || (code >= 0xd800 && code <= 0xdfff)) throw new Error('Malformed UTF-8');
      length = 3;
    } else if (lead >= 0xf0 && lead < 0xf5) {
      code = ((lead & 0x07) << 18) | (continuation(1) << 12) | (continuation(2) << 6) | continuation(3);
      if (code < 0x10000 || code > 0x10ffff) throw new Error('Malformed UTF-8');
      length = 4;
    } else {
      throw new Error('Malformed UTF-8');
    }
    text += String.fromCodePoint(code);
    index += length;
  }
  return text;
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_VALUE = new Map(Array.from(BASE64_ALPHABET, (letter, value) => [letter, value]));

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    const triple = (first << 16) | ((second ?? 0) << 8) | (third ?? 0);
    out += BASE64_ALPHABET[(triple >> 18) & 63];
    out += BASE64_ALPHABET[(triple >> 12) & 63];
    out += second === undefined ? '=' : BASE64_ALPHABET[(triple >> 6) & 63];
    out += third === undefined ? '=' : BASE64_ALPHABET[triple & 63];
  }
  return out;
}

/** Strict decoding: anything that is not canonical base64 throws, rather than being silently "repaired". */
export function base64ToBytes(base64: string): Uint8Array {
  if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new Error('Invalid base64');
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array((base64.length / 4) * 3 - padding);
  let written = 0;
  for (let index = 0; index < base64.length; index += 4) {
    const values = [0, 1, 2, 3].map((offset) => BASE64_VALUE.get(base64[index + offset] ?? '=') ?? 0);
    const triple = ((values[0] ?? 0) << 18) | ((values[1] ?? 0) << 12) | ((values[2] ?? 0) << 6) | (values[3] ?? 0);
    for (const shift of [16, 8, 0]) {
      if (written < bytes.length) bytes[written++] = (triple >> shift) & 0xff;
    }
  }
  return bytes;
}
