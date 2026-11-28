// Apollo (Lospec, by AdamCYounis, 46 colours): the colour scheme of the city's picture, shared with the factory scenes.
// It has true blues and warm tans, so earth reads as earth (red over green over blue) and water and sky as blue. The
// palette grade (paletteGrade.tsx) pulls the finished frame softly toward it; the scenery's own colours take mixes of it.
import { Color } from 'three'

export const apollo = {
  // blues
  blue0: '#172038', blue1: '#253a5e', blue2: '#3c5e8b', blue3: '#4f8fba', blue4: '#73bed3', blue5: '#a4dddb',
  // greens
  green0: '#19332d', green1: '#25562e', green2: '#468232', green3: '#75a743', green4: '#a8ca58', green5: '#d0da91',
  // earth
  earth0: '#4d2b32', earth1: '#7a4841', earth2: '#ad7757', earth3: '#c09473', earth4: '#d7b594', earth5: '#e7d5b3',
  // rust and gold
  rust0: '#341c27', rust1: '#602c2c', rust2: '#884b2b', rust3: '#be772b', rust4: '#de9e41', rust5: '#e8c170',
  // reds
  red0: '#241527', red1: '#411d31', red2: '#752438', red3: '#a53030', red4: '#cf573c', red5: '#da863e',
  // purples
  purple0: '#1e1d39', purple1: '#402751', purple2: '#7a367b', purple3: '#a23e8c', purple4: '#c65197', purple5: '#df84a5',
  // greys
  grey0: '#090a14', grey1: '#10141f', grey2: '#151d28', grey3: '#202e37', grey4: '#394a50', grey5: '#577277',
  grey6: '#819796', grey7: '#a8b5b2', grey8: '#c7cfcc', grey9: '#ebede9',
} as const

export type ApolloName = keyof typeof apollo

/** a weighted sRGB mix of Apollo colours, as a hex string */
export function amix(...parts: [ApolloName, number][]): string {
  const total = parts.reduce((a, [, w]) => a + w, 0)
  const rgb = [0, 2, 4].map(i => parts.reduce((a, [name, w]) => a + parseInt(apollo[name].slice(1 + i, 3 + i), 16) * w, 0) / total)
  return '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
}

/** the 46 colours, sRGB 0-1, for the grade */
export const apolloSRGB: [number, number, number][] = Object.values(apollo).map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number])

export const apolloColor = (name: ApolloName) => new Color(apollo[name])
