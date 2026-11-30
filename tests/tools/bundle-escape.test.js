import { describe, it, expect } from 'vitest';
import { escapeScript, escapeStyle } from '../../tools/bundle.mjs';

const unescape = (text) => text.replaceAll(String.raw`<\/`, '</');

describe('內嵌前的跳脫', () => {
  it.each(['</script>', '</SCRIPT>', '</ScRiPt >', 'a</script\n>b</Script>'])(
    'escapeScript 不留下 </script(%j)',
    (input) => {
      const out = escapeScript(`var s="${input}";x()`);
      expect(out).not.toMatch(/<\/script/i);
      expect(unescape(out)).toBe(`var s="${input}";x()`);
    },
  );
  it.each(['</style>', '</STYLE>', '</StYlE >'])('escapeStyle 不留下 </style(%j)', (input) => {
    const css = `.a::after{content:"${input}"}/* ${input} */`;
    const out = escapeStyle(css);
    expect(out).not.toMatch(/<\/style/i);
    expect(unescape(out)).toBe(css);
  });
  it('沒有相關字串時內容不變', () => {
    expect(escapeScript('a<b</div>')).toBe('a<b</div>');
    expect(escapeStyle('a{color:red}')).toBe('a{color:red}');
  });
});
