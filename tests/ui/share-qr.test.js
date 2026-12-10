import { describe, it, expect } from 'vitest';
import jsQR from 'jsqr';
import { qrMatrix } from '../../src/ui/share/qr.js';

const GAME_URL_TEXT = 'https://kennyyytu0328.github.io/Game_ValorPartyBossRush/';

// Paints the matrix into RGBA pixels with a white quiet zone, like the card does.
function toImageData(m, scale = 4, quiet = 4) {
  const width = (m.size + quiet * 2) * scale;
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let row = 0; row < m.size; row += 1) {
    for (let col = 0; col < m.size; col += 1) {
      if (!m.isDark(row, col)) continue;
      for (let y = 0; y < scale; y += 1) {
        for (let x = 0; x < scale; x += 1) {
          const i = (((row + quiet) * scale + y) * width + (col + quiet) * scale + x) * 4;
          data[i] = 0; data[i + 1] = 0; data[i + 2] = 0;
        }
      }
    }
  }
  return { data, width, height: width };
}

describe('qrMatrix', () => {
  it('encodes the game URL so a scanner reads it back', () => {
    const { data, width, height } = toImageData(qrMatrix(GAME_URL_TEXT));
    expect(jsQR(data, width, height)?.data).toBe(GAME_URL_TEXT);
  });

  it('size is a valid QR size (21 + 4k)', () => {
    expect((qrMatrix(GAME_URL_TEXT).size - 21) % 4).toBe(0);
  });
});
