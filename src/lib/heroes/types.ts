/** One hero of «رحلة بطل». Every screen, printed sheet and design file is built from this. */
export type L = { ar: string; en: string };

export type HeroIconName =
  | 'ship' | 'scroll' | 'crown' | 'castle' | 'swords' | 'map' | 'clock' | 'search' | 'book' | 'star' | 'user' | 'flag'
  | 'calendar' | 'trophy' | 'home' | 'school' | 'friends' | 'target' | 'mountain' | 'plant' | 'hand' | 'pencil' | 'check'
  | 'close' | 'print' | 'share' | 'download' | 'forward' | 'back' | 'undo' | 'moon' | 'sunrise' | 'copy';

/** How sure the history books are. `approx` is printed with «نحو»; `disputed` is explained. */
export type Certainty = 'agreed' | 'approx' | 'disputed';

export interface Place { id: string; name: L; lon: number; lat: number; /** label side */ side?: 'start' | 'end' | 'top' | 'bottom' }
export interface MapView { lon: number; lat: number; /** width in degrees of longitude */ span: number }

export interface Hero {
  slug: string;
  number: string;
  published: boolean;
  name: L;
  tagline: L;
  /** Wide cover art, no text in it. */
  cover: string;
  scene: string;
  value: { name: L; meaning: L; verse?: { text: string; ref: L } };
  /**
   * The hero's trait shown in the most important moment of their life — the heart of every
   * hero (the owner's rule). The child stands in the hero's place and chooses first, then
   * learns what the hero did. The first choice is the hero's.
   */
  moment: {
    title: L; situation: L; question: L;
    choices: { text: L; reply: L }[];
    lesson: L;
  };
  facts: { icon: HeroIconName; label: L; value: L }[];
  story: { icon: HeroIconName; title: L; text: L }[];
  didYouKnow: L[];
  /** The identity card. `options[0]` is the right answer; the screen shuffles them. */
  identity: { id: string; icon: HeroIconName; label: L; options: L[]; hint: L }[];
  map: { places: Place[]; full: MapView; /** the printed map: leave room round the places for their names */ print: MapView; stations: { place: string; icon: HeroIconName; view: MapView; choices: string[]; clue: L; year: L; fact: L; /** where the name stands from its dot on the finished and printed map, in % of its width: [east, south] */ at?: [number, number] }[] };
  /** In the right order. */
  timeline: { id: string; icon: HeroIconName; title: L; year: L }[];
  /** «المحقّق الصغير»: is it established, or only a famous tale? */
  detective: { text: L; established: boolean; why: L }[];
  words: { word: L; meaning: L }[];
  challenge: { icon: HeroIconName; text: L }[];
  reflection: L;
  /** For the designers: what the product must not print, and why. */
  editorial: L[];
  sources: { claim: string; certainty: Certainty; from: string }[];
}
