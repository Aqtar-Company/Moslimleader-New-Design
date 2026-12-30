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
  /** Who the page speaks to in Arabic. 'f' for a girls' game, 'm' otherwise. */
  voice: 'f' | 'm';
  /** Set when the game reports scores: its number of levels and the most one level can give. */
  score?: { levels: number; maxPerLevel: number };
  ar: { name: string; text: string; tags: string[]; play: string };
  en: { name: string; text: string; tags: string[]; play: string };
}

export const TAREEQ_GAMES: TareeqGame[] = [
  {
    id: 'homat',
    href: 'https://aqtardesign.com/homat/',
    cover: '/games/homat.webp',
    og: '/games/homat-og.jpg',
    color: '#a8341c',
    voice: 'm',
    // A strong finish of the longest level is about 31,000 points.
    score: { levels: 14, maxPerLevel: 60000 },
    ar: {
      name: 'حُماة المآذن',
      text: 'خمسة أبطال من السويس يدافعون عن مدينتهم في أكتوبر 1973. احمِ الأهالي وأخرجهم من تحت الركام، وأوقف الدبابات، ونفّذ مهمات الليل والقناة.',
      tags: ['من 12 سنة', 'بطولات السويس', '14 مرحلة', 'مجانية'],
      play: 'العب الآن',
    },
    en: {
      name: 'Protectors of the Minarets',
      text: 'Five heroes from Suez defend their city in October 1973. Protect its people, free them from the rubble, stop the tanks and take on night and canal missions.',
      tags: ['Ages 12+', 'Suez 1973', '14 levels', 'Free', 'In Arabic'],
      play: 'Play now',
    },
  },
  {
    id: 'rahima',
    href: 'https://aqtardesign.com/rahima/',
    cover: '/games/rahima.webp',
    og: '/games/rahima-og.jpg',
    color: '#c81e6b',
    voice: 'f',
    score: { levels: 12, maxPerLevel: 1500 },
    ar: {
      name: 'رحيمة',
      text: 'رافقي رحيمة في المدرسة والمول والحديقة وبيت الجدة وليلة العيد. تختار ما يشبه قيمها، وتساعد من حولها، وتترك ما يثقل حقيبتها.',
      tags: ['للبنات من 8 سنوات', 'قيم تربوية', '12 مرحلة', 'مجانية'],
      play: 'العبي الآن',
    },
    en: {
      name: 'Rahima',
      text: 'Join Rahima at school, the mall, the park, her grandmother’s home and on Eid night. She chooses what fits her values, helps others and leaves behind what weighs her bag down.',
      tags: ['Girls 8+', 'Values', '12 levels', 'Free', 'In Arabic'],
      play: 'Play now',
    },
  },
];
