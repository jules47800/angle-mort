/**
 * Dimensions d'une image PNG, JPEG ou WebP lues dans son en-tête, sans dépendance.
 * Sert pour les images produites côté serveur (correctif v2 généré, import par le MCP),
 * où le navigateur ne peut pas les mesurer.
 */
export type ImageInfo = { width: number; height: number; mime: "image/png" | "image/jpeg" | "image/webp"; ext: "png" | "jpg" | "webp" };

export function imageInfo(buf: Uint8Array): ImageInfo | null {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const ascii = (from: number, len: number) => String.fromCharCode(...buf.subarray(from, from + len));

  // PNG : signature, puis le bloc IHDR (largeur et hauteur sur 4 octets, gros-boutiste).
  if (buf.length >= 24 && buf[0] === 0x89 && ascii(1, 3) === "PNG") {
    return { width: dv.getUint32(16), height: dv.getUint32(20), mime: "image/png", ext: "png" };
  }

  // JPEG : on parcourt les segments jusqu'à un marqueur SOF (début de trame).
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return null;
      const marker = buf[i + 1];
      const len = dv.getUint16(i + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isSof) return { width: dv.getUint16(i + 7), height: dv.getUint16(i + 5), mime: "image/jpeg", ext: "jpg" };
      i += 2 + len;
    }
    return null;
  }

  // WebP : conteneur RIFF, puis un bloc VP8X, VP8L ou VP8.
  if (buf.length >= 30 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    const chunk = ascii(12, 4);
    const u24 = (o: number) => buf[o] | (buf[o + 1] << 8) | (buf[o + 2] << 16);
    if (chunk === "VP8X") return { width: u24(24) + 1, height: u24(27) + 1, mime: "image/webp", ext: "webp" };
    if (chunk === "VP8L") {
      const b = dv.getUint32(21, true);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1, mime: "image/webp", ext: "webp" };
    }
    if (chunk === "VP8 ") return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff, mime: "image/webp", ext: "webp" };
  }
  return null;
}
