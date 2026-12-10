// Thin wrapper over the vendored qrcode-generator: text in, module matrix out.
import { qrcode } from './vendor/qrcode-generator.js';

const AUTO_TYPE = 0;
const ERROR_LEVEL = 'M';

export function qrMatrix(text) {
  const qr = qrcode(AUTO_TYPE, ERROR_LEVEL);
  qr.addData(text);
  qr.make();
  return { size: qr.getModuleCount(), isDark: (row, col) => qr.isDark(row, col) };
}
