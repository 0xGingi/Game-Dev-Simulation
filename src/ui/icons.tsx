// Game Dev Simulation pixel icons: 12x12 sprites on the shared palette (see pixel.tsx).
// Glyph icons use 'x' (currentColor) so they follow button text color.
import { PAL, Sprite } from './pixel'

const ICONS = {
  gamepad: ['............', '............', '..kkkkkkkk..', '.kppppppppk.', 'kppwpppppypk', 'kpwwwpppyprk', 'kppwppppprpk', 'kppppppppppk', 'kpppkkkkpppk', '.kpk....kpk.', '..k......k..', '............'],
  fire: ['......k.....', '.....kok....', '.....kook...', '....kooook..', '...koooooko.', '..koooyooook', '.koooyyyoook', '.kooyyyyyook', '.kooyywyyook', '..kooyyyook.', '...kkoookk..', '.....kkk....'],
  trophy: ['............', '..kkkkkkkk..', 'kkkyyyywykkk', 'k.kyyyywyk.k', 'k.kyyyyyyk.k', '.kkyyyyyykk.', '...kyyyyk...', '....kYYk....', '....kYYk....', '...knnnnk...', '...knnnnk...', '...kkkkkk...'],
  medal: ['.kbbk..krrk.', '.kbbbkkrrrk.', '..kbbbrrrk..', '...kbbrrk...', '....kkkk....', '...kyyyyk...', '..kyywyyyk..', '..kywyyyyk..', '..kyyyyyyk..', '..kyyyyYyk..', '...kyyYYk...', '....kkkk....'],
  star: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkkywykkkk', 'kyyyyyyyyyyk', '.kyyyyyyyyk.', '..kyyyyyyk..', '..kyyyyyyk..', '.kyyykkyyyk.', '.kyyk..kyyk.', 'kyyk....kyyk', 'kkk......kkk'],
  heart: ['............', '.kkk....kkk.', 'krrrk..krrrk', 'krwrrkkrrrrk', 'krwrrrrrrrrk', 'krrrrrrrrrrk', '.krrrrrrrrk.', '..krrrrrrk..', '...krrrrk...', '....krrk....', '.....kk.....', '............'],
  coin: ['............', '..kkkkkkkk..', '.kyywyyyyyk.', '.kYyyyyyyYk.', '..kkkkkkkk..', '.kyyyyyyyyk.', '.kYYYYYYYYk.', '..kkkkkkkk..', '.kyyyyyyyyk.', '.kYYYYYYYYk.', '..kkkkkkkk..', '............'],
  calendar: ['...k....k...', '.kkrkkkkrkk.', '.krrrrrrrrk.', '.krrrrrrrrk.', '.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwGwGwGwwk.', '.kwwwwwwwwk.', '.kwGwGwrwwk.', '.kwwwwwwwwk.', '.kkkkkkkkkk.', '............'],
  flask: ['....kkkk....', '....kwwk....', '....kwwk....', '....kwwk....', '...kwwwwk...', '..kwwwwwwk..', '..kllllllk..', '.kllwlllllk.', '.kllllllwlk.', '.kLLLLLLLLk.', '..kkkkkkkk..', '............'],
  briefcase: ['............', '....kkkk....', '....k..k....', '.kkkkkkkkkk.', '.knnnnnnnnk.', '.knnnnnnnnk.', '.kkkkyykkkk.', '.knnnyynnnk.', '.knnnnnnnnk.', '.kNNNNNNNNk.', '.kkkkkkkkkk.', '............'],
  idea: ['....kkkk....', '...kyyyyk...', '..kyywyyyk..', '..kywyyyyk..', '..kyyyyyyk..', '..kyyYYyyk..', '...kyYYyk...', '....kyyk....', '....kggk....', '....kGGk....', '....kggk....', '.....kk.....'],
  globe: ['....kkkk....', '..kkbbllkk..', '.kbbbllllbk.', '.kbblllbbbk.', 'kbbbllbbbbbk', 'kbbbbbbbllbk', 'kbllbbbbllbk', 'kblllbbblbbk', '.kbllbbbbbk.', '.kbbbbbllbk.', '..kkbbbbkk..', '....kkkk....'],
  toolbox: ['............', '....kkkk....', '...k....k...', '.kkkkkkkkkk.', '.krrrrrrrrk.', '.krrrrrrrrk.', '.kkkgkkgkkk.', '.krrgrrgrrk.', '.krrrrrrrrk.', '.kRRRRRRRRk.', '.kkkkkkkkkk.', '............'],
  box: ['............', '.kkkkkkkkkk.', '.kttttnnttk.', '.kttttnnttk.', '.kkkkkkkkkk.', '.kttttttttk.', '.kttttttttk.', '.ktkkkkkktk.', '.ktkwwwwktk.', '.ktkkkkkktk.', '.kkkkkkkkkk.', '............'],
  bug: ['...k....k...', '....k..k....', '....kkkk....', '..kkkkkkkk..', '.krrrkkrrrk.', '.krkrkkrkrk.', 'krrrrkkrrrrk', 'krkrrkkrrkrk', 'krrrrkkrrrrk', '.krrrkkrrrk.', '..kkkkkkkk..', '............'],
  beach: ['....kkkk....', '..kkowowkk..', '.kowowowowk.', 'kowowowowowk', 'kkkkkkkkkkkk', '.....kn.....', '.....kn.....', '.....kn.....', '.....kn.....', '.....kn.....', 'yyyyykyyyyyy', 'YYYYYYYYYYYY'],
  book: ['............', '.kkkkkkkkk..', '.kbbbbbbbbk.', '.kbwwwwwbbk.', '.kbbbbbbbbk.', '.kbwwwwbbbk.', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '.kBBBBBBBBk.', '.kwwwwwwwwk.', '..kkkkkkkkk.', '............'],
  mic: ['....kkkk....', '...kggggk...', '...kgwggk...', '...kGGGGk...', '...kggggk...', '...kGGGGk...', '..k.kkkk.k..', '..k......k..', '...kk..kk...', '.....kk.....', '....kkkk....', '............'],
  rocket: ['.....kk.....', '....kwwk....', '...kwwwwk...', '...kwbbwk...', '...kwbbwk...', '...kwwwwk...', '..rkwwwwkr..', '.krkwwwwkrk.', '.krkkkkkkrk.', '..k.koyk.k..', '....koyk....', '.....yy.....'],
  sparkle: ['....k.......', '....k.......', '...kyk......', 'kkkyyykkk...', '...kyk......', '....k...k...', '........k...', '.......kyk..', '......kyyyk.', '.......kyk..', '........k...', '............'],
  tag: ['............', '...kkkkkkkk.', '..koooooook.', '.kowkooooook', 'kooooooooook', '.koooooooook', '..kooooooook', '...kkkkkkkkk', '............', '............', '............', '............'],
  bandage: ['............', '............', '............', '.kkkkkkkkkk.', 'kttttwwttttk', 'kttwtwtwtttk', 'kttttwwttttk', '.kkkkkkkkkk.', '............', '............', '............', '............'],
  wrench: ['........kk..', '.......kgk.k', '......kggkgk', '......kgggk.', '.....kgggk..', '....kgggk...', '...kgggk....', '..kgggk.....', '.kgggk......', 'kgggk.......', 'kggk........', '.kk.........'],
  sequel: ['............', '.kkkkkkkkkk.', '.kbbbbbbbbk.', '.kbwbbwbbbk.', '.kbbwbbwbbk.', '.kbbbwbbwbk.', '.kbbwbbwbbk.', '.kbwbbwbbbk.', '.kbbbbbbbbk.', '.kBBBBBBBBk.', '.kkkkkkkkkk.', '............'],
  tv: ['...k....k...', '....k..k....', '.kkkkkkkkkk.', '.knnnnnnnnk.', '.knwccccnyk.', '.kncccccnnk.', '.kncccccnyk.', '.kncccccnnk.', '.knnnnnnnnk.', '.kkkkkkkkkk.', '..k......k..', '............'],
  party: ['.....r...y..', '..y.......b.', '........r...', '...k..b.....', '..kok......y', '.koyok..r...', '.kooyok.....', 'koyooyok....', 'kooyoook.b..', 'koooyyok....', 'kkkkkkk.....', '............'],
  gift: ['...k....k...', '..kyykkyyk..', '.kkkkkkkkkk.', '.kLLLLyyLLk.', '.kkkkkkkkkk.', '..klllyylk..', '..klllyylk..', '..klllyylk..', '..klllyylk..', '..kLLLyyLk..', '..kkkkkkkk..', '............'],
  cloud: ['............', '............', '....kkkk....', '...kwwwwk...', '.kkwwwwwwkk.', 'kwwwwwwwwwwk', 'kwwwwwwwwwgk', 'kwwwwwwwwggk', '.kgggggggggk', '..kkkkkkkkk.', '............', '............'],
  floppy: ['............', '.kkkkkkkkkk.', '.kbbggggbbk.', '.kbbgkggbbk.', '.kbbggggbbk.', '.kbbbbbbbbk.', '.kbwwwwwwbk.', '.kbwGGGGwbk.', '.kbwwwwwwbk.', '.kbwwwwwwbk.', '.kkkkkkkkkk.', '............'],
  lock: ['....kkkk....', '...kggggk...', '..kgk..kgk..', '..kgk..kgk..', '.kkkkkkkkkk.', '.kyyyyyyyyk.', '.kyyykkyyyk.', '.kyyykkyyyk.', '.kyyyykyyyk.', '.kYYYYYYYYk.', '.kkkkkkkkkk.', '............'],
  warning: ['.....kk.....', '....kyyk....', '....kyyk....', '...kyyyyk...', '...kykkyk...', '..kyykkyyk..', '..kyykkyyk..', '.kyyyyyyyyk.', '.kyyykkyyyk.', 'kyyyyyyyyyyk', 'kkkkkkkkkkkk', '............'],
  chart: ['............', '.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwwwwwmwwk.', '.kwwwlwmwwk.', '.kwwwlwmwwk.', '.kwbwlwmwwk.', '.kwbwlwmwwk.', '.kwbwlwmwwk.', '.kwwwwwwwwk.', '.kkkkkkkkkk.', '............'],
  dice: ['............', '.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwkwwwwkwk.', '.kwwwwwwwwk.', '.kwwwrrwwwk.', '.kwwwrrwwwk.', '.kwwwwwwwwk.', '.kwkwwwwkwk.', '.kggggggggk.', '.kkkkkkkkkk.', '............'],
  pencil: ['........kkk.', '.......kmmmk', '......kgmmk.', '.....kyggk..', '....kyyyk...', '...kyyyk....', '..kyyyk.....', '.ktyyk......', '.kttk.......', 'kkkk........', '............', '............'],
  sleep: ['............', '.......pppp.', '.........p..', '........p...', '.......pppp.', '.ppppp......', '....p.......', '...p........', '..p.........', '.ppppp......', '............', '............'],
  speaker: ['............', '.....k......', '....kk......', '...kgk..x...', 'kkkggk...x..', 'kggggk.x..x.', 'kggggk.x..x.', 'kkkggk...x..', '...kgk..x...', '....kk......', '.....k......', '............'],
  mute: ['............', '.....k......', '....kk......', '...kgk......', 'kkkggk.r..r.', 'kggggk..rr..', 'kggggk..rr..', 'kkkggk.r..r.', '...kgk......', '....kk......', '.....k......', '............'],
  badgeCheck: ['...kkkkkk...', '.kkllllllkk.', '.kllllllllk.', 'kllllllllwlk', 'klllllllwllk', 'kllwlllwlllk', 'klllwlwllllk', 'kllllwlllllk', '.kllllllllk.', '.kkllllllkk.', '...kkkkkk...', '............'],
  person: ['....kkkk....', '...kNNNNk...', '...ktkktk...', '...kttttk...', '....kkkk....', '..kkbbbbkk..', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '.kkkkkkkkkk.', '............', '............'],
  news: ['............', '.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwkkkkkkwk.', '.kwwwwwwwwk.', '.kwGGwGGGwk.', '.kwwwwwwwwk.', '.kwGGwGGGwk.', '.kwwwwwwwwk.', '.kwGGGwGGwk.', '.kkkkkkkkkk.', '............'],
  question: ['...kkkkkk...', '..kbbbbbbk..', '.kbbwwwwbbk.', '.kbwbbbbwbk.', '.kbbbbbbwbk.', '.kbbbbbwbbk.', '.kbbbbwbbbk.', '.kbbbbwbbbk.', '.kbbbbbbbbk.', '.kbbbbwbbbk.', '..kbbbbbbk..', '...kkkkkk...'],
  // glyphs (currentColor)
  play: ['............', '...x........', '...xxx......', '...xxxxx....', '...xxxxxxx..', '...xxxxxxxx.', '...xxxxxxxx.', '...xxxxxxx..', '...xxxxx....', '...xxx......', '...x........', '............'],
  pause: ['............', '..xxx..xxx..', '..xxx..xxx..', '..xxx..xxx..', '..xxx..xxx..', '..xxx..xxx..', '..xxx..xxx..', '..xxx..xxx..', '..xxx..xxx..', '..xxx..xxx..', '..xxx..xxx..', '............'],
  fast: ['............', '............', '.x....x.....', '.xx...xx....', '.xxx..xxx...', '.xxxx.xxxx..', '.xxxx.xxxx..', '.xxx..xxx...', '.xx...xx....', '.x....x.....', '............', '............'],
  fastest: ['............', '............', 'x....x....xx', 'xx...xx...xx', 'xxx..xxx..xx', 'xxxx.xxxx.xx', 'xxxx.xxxx.xx', 'xxx..xxx..xx', 'xx...xx...xx', 'x....x....xx', '............', '............'],
  check: ['............', '............', '............', '..........xx', '.........xx.', '........xx..', '.xx....xx...', '..xx..xx....', '...xxxx.....', '....xx......', '............', '............'],
  close: ['............', '............', '.xx......xx.', '..xx....xx..', '...xx..xx...', '....xxxx....', '....xxxx....', '...xx..xx...', '..xx....xx..', '.xx......xx.', '............', '............'],
  up: ['............', '............', '............', '.....xx.....', '....xxxx....', '...xxxxxx...', '..xxxxxxxx..', '.xxxxxxxxxx.', '............', '............', '............', '............'],
  down: ['............', '............', '............', '.xxxxxxxxxx.', '..xxxxxxxx..', '...xxxxxx...', '....xxxx....', '.....xx.....', '............', '............', '............', '............'],
  download: ['.....xx.....', '.....xx.....', '.....xx.....', '.....xx.....', '.....xx.....', '..xx.xx.xx..', '...xxxxxx...', '....xxxx....', '.....xx.....', '............', 'xx........xx', 'xxxxxxxxxxxx'],
  upload: ['.....xx.....', '....xxxx....', '...xxxxxx...', '..xx.xx.xx..', '.....xx.....', '.....xx.....', '.....xx.....', '.....xx.....', '.....xx.....', '............', 'xx........xx', 'xxxxxxxxxxxx'],
} satisfies Record<string, readonly string[]>

export type IconName = keyof typeof ICONS
export const ICON_SPRITES: Record<IconName, readonly string[]> = ICONS

/**
 * Pixel icon. In HTML it sits on the text baseline; inside another <svg> pass x/y to place it
 * (size 12 = one sprite pixel per scene pixel). Decorative unless `label` is given.
 */
export function Icon({ name, size = 18, label, x, y, className }: { name: IconName; size?: number; label?: string; x?: number; y?: number; className?: string }) {
  return (
    <svg className={`icon ${className ?? ''}`} viewBox="0 0 12 12" width={size} height={size} x={x} y={y} shapeRendering="crispEdges"
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      {label && <title>{label}</title>}
      <Sprite rows={ICONS[name]} pal={PAL} />
    </svg>
  )
}
