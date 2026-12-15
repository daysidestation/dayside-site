// tools/tokens/hero.mjs
// Width of each hero line in em, as the browser lays it out: kerned advances plus
// CSS letter-spacing after every character. fontkit is pure JS, so this runs on Amplify.
import * as fontkit from 'fontkit';

const FONT = new URL('./fonts/Gabarito-VariableFont_wght.ttf', import.meta.url).pathname;

export function measureHero({ lines, weight, tracking }) {
  const font = fontkit.openSync(FONT).getVariation({ wght: weight });
  return lines.map(s => {
    const run = font.layout(s);
    const adv = run.positions.reduce((w, p) => w + p.xAdvance, 0);
    return adv / font.unitsPerEm + tracking * [...s].length;
  });
}
