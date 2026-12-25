import qrcode from "qrcode-generator";

/**
 * Real QR encoding — byte mode, error correction M (15% damage tolerance,
 * the right default for print decks). The lib picks the smallest version
 * that fits the payload. Returns the dark-module matrix.
 */
export function encodeQr(content: string): boolean[][] {
  const qr = qrcode(0, "M");
  qr.addData(content.slice(0, 512)); // byte-mode capacity guard
  qr.make();
  const size = qr.getModuleCount();
  const matrix: boolean[][] = [];
  for (let row = 0; row < size; row++) {
    const line: boolean[] = [];
    for (let col = 0; col < size; col++) line.push(qr.isDark(row, col));
    matrix.push(line);
  }
  return matrix;
}
