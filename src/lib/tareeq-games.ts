/**
 * Moslim Leader games shown on /tareeq/games, in display order.
 * To add a game: put its cover (about 1100×514) in public/games and add an entry here.
 */
export interface TareeqGame {
  id: string;
  /** Where the game's files live. It plays in a frame over /tareeq/games/<id>; its host must be in
   *  frame-src in next.config, and it must send { game, ready } once it can be closed from inside. */
  href: string;
  cover: string;
  /** 1200×630 JPG for link previews. */
  og: string;
  color: string;
  /** Set when the game reports scores: its number of levels and the most one level can give. */
  score?: { levels: number; maxPerLevel: number };
  ar: { name: string; text: string; tags: string[]; play: string };
  en: { name: string; text: string; tags: string[]; play: string };
}

export const TAREEQ_GAMES: TareeqGame[] = [
  {
    id: 'rahima',
    href: 'https://aqtardesign.com/rahima/',
    cover: '/games/rahima.webp',
    og: '/games/rahima-og.jpg',
    color: '#c81e6b',
    score: { levels: 12, maxPerLevel: 1500 },
    ar: {
      name: 'رحيمة',
      text: 'رافقي رحيمة في المدرسة والمول والحديقة وبيت الجدة وليلة العيد. تختار ما يشبه قيمها، وتساعد من حولها، وتترك ما يثقل حقيبتها.',
      tags: ['للبنات من 8 سنوات', 'مغامرات وقيم', '12 مرحلة', 'مجانية'],
      play: 'العبي الآن',
    },
    en: {
      name: 'Rahima',
      text: 'Join Rahima at school, the mall, the park, her grandmother’s home and on Eid night. She chooses what fits her values, helps others and leaves behind what weighs her bag down.',
      tags: ['Girls 8+', 'Adventure and values', '12 levels', 'Free', 'In Arabic'],
      play: 'Play now',
    },
  },
];
