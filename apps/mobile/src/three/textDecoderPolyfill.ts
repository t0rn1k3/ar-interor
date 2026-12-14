/**
 * three's GLTFLoader reads the glTF JSON chunk with `TextDecoder`, which not
 * every Hermes build provides. This UTF-8-only fallback is installed only when
 * the global is missing.
 */
class Utf8Decoder {
  readonly encoding = 'utf-8';
  readonly fatal = false;
  readonly ignoreBOM = false;

  decode(input?: ArrayBuffer | ArrayBufferView): string {
    if (input === undefined) {
      return '';
    }
    const bytes =
      input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);

    let output = '';
    let index = 0;
    while (index < bytes.length) {
      const first = bytes[index];
      let codePoint: number;
      let length: number;
      if (first < 0x80) {
        codePoint = first;
        length = 1;
      } else if (first >= 0xf0) {
        codePoint = first & 0x07;
        length = 4;
      } else if (first >= 0xe0) {
        codePoint = first & 0x0f;
        length = 3;
      } else if (first >= 0xc0) {
        codePoint = first & 0x1f;
        length = 2;
      } else {
        output += '\uFFFD';
        index += 1;
        continue;
      }
      for (let offset = 1; offset < length; offset += 1) {
        codePoint = (codePoint << 6) | ((bytes[index + offset] ?? 0) & 0x3f);
      }
      output += String.fromCodePoint(codePoint);
      index += length;
    }
    return output;
  }
}

if (typeof globalThis.TextDecoder === 'undefined') {
  Object.defineProperty(globalThis, 'TextDecoder', {
    value: Utf8Decoder,
    configurable: true,
    writable: true,
  });
}
