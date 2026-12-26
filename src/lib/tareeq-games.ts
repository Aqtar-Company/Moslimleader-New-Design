/**
 * Moslim Leader games shown on /tareeq/games, in display order.
 * To add a game: put its cover (about 1100×514) in public/games and add an entry here.
 */
export interface TareeqGame {
  id: string;
  /** Where the game runs. It opens in its own tab, so it keeps its own full screen and sound. */
  href: string;
  cover: string;
  color: string;
  ar: { name: string; text: string; tags: string[]; play: string };
  en: { name: string; text: string; tags: string[]; play: string };
}

export const TAREEQ_GAMES: TareeqGame[] = [
  {
    id: 'rahima',
    href: 'https://aqtardesign.com/rahima/',
    cover: '/games/rahima.webp',
    color: '#c81e6b',
    ar: {
      name: 'رحيمة',
      text: 'رافقي رحيمة في المدرسة والمول والحديقة وطريق البيت. تختار ما يشبه قيمها، وتساعد من حولها، وتترك ما يثقل حقيبتها.',
      tags: ['للبنات من 8 سنوات', 'مغامرات وقيم', '10 مراحل', 'مجانية'],
      play: 'العبي الآن',
    },
    en: {
      name: 'Rahima',
      text: 'Join Rahima at school, the mall, the park and on the way home. She chooses what fits her values, helps others and leaves behind what weighs her bag down.',
      tags: ['Girls 8+', 'Adventure and values', '10 levels', 'Free', 'In Arabic'],
      play: 'Play now',
    },
  },
];
