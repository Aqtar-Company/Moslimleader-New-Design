import type { Hero } from './types';

/**
 * 01 — طارق بن زياد.
 *
 * Reviewed 2026-12-22 against Ibn al-Athir (al-Kamil, year 92) and later studies, through
 * excerpts. Rules kept here: a date the books differ on is written with «نحو»; the burning of
 * the ships and the speech are NEVER told as fact (they are the «detective» stage); Córdoba
 * was taken by Mughith al-Rumi, sent by Tariq. `sources` says what each claim rests on.
 */
export const tariq: Hero = {
  slug: 'tariq-ibn-ziyad',
  number: '01',
  published: true,
  name: { ar: 'طارق بن زياد', en: 'Tariq ibn Ziyad' },
  tagline: { ar: 'عبر البحر بجيش صغير وعزيمة كبيرة', en: 'He crossed the sea with a small army and great resolve' },
  cover: '/heroes/tariq-ibn-ziyad/cover.webp',
  scene: '/heroes/tariq-ibn-ziyad/scene.webp',
  value: {
    name: { ar: 'العَزْم', en: 'Resolve' },
    meaning: { ar: 'العزم هو أن تثبت على هدفك، ولا تتراجع مهما كانت التحديات.', en: 'Resolve means holding on to your goal and not turning back, whatever the challenge.' },
    verse: { text: 'فَإِذَا عَزَمْتَ فَتَوَكَّلْ عَلَى اللَّهِ', ref: { ar: 'سورة آل عمران: 159', en: 'Aal Imran 3:159 — “Once you have resolved, put your trust in Allah.”' } },
  },
  moment: {
    title: { ar: 'قبل معركة وادي لَكَّة', en: 'Before the battle of Wadi Lakka' },
    situation: {
      ar: 'عبر طارق البحر ومعه نحو 7000 جندي. ثم وصله الخبر: ملك القوط قادم بجيش أكبر بكثير. البحر خلفه، والطريق أمامه صعب.',
      en: 'Tariq has crossed the sea with about 7,000 men. Then the news arrives: the Visigoth king is coming with a far larger army. The sea is behind him and the road ahead is hard.',
    },
    question: { ar: 'لو كنت مكان طارق، ماذا تفعل؟', en: 'If you were Tariq, what would you do?' },
    choices: [
      {
        text: { ar: 'أثبت على هدفي، وأطلب المساعدة، وأستعد جيداً', en: 'Hold on to my goal, ask for help and prepare well' },
        reply: { ar: 'هذا ما فعله طارق! أرسل إلى موسى بن نصير يطلب المدد، فجاءه نحو 5000 جندي، ثم ثبت حتى جاء النصر.', en: 'That is what Tariq did! He sent to Musa ibn Nusayr for help, about 5,000 men came, and he stood firm until victory.' },
      },
      {
        text: { ar: 'أرجع من حيث أتيت، فالأمر صعب', en: 'Go back the way I came; it is too hard' },
        reply: { ar: 'الخوف شعور طبيعي، لكن طارقاً لم يترك هدفه عند أول صعوبة. جرّب اختياراً آخر.', en: 'Feeling afraid is natural, but Tariq did not leave his goal at the first difficulty. Try another choice.' },
      },
      {
        text: { ar: 'أهجم فوراً وحدي دون استعداد', en: 'Attack at once, alone and unprepared' },
        reply: { ar: 'العزم ليس تهوّراً. طارق فكّر واستعد أولاً. جرّب اختياراً آخر.', en: 'Resolve is not recklessness. Tariq thought and prepared first. Try another choice.' },
      },
    ],
    lesson: { ar: 'العزم أن تثبت على هدفك، وتأخذ بالأسباب، وتتوكل على الله.', en: 'Resolve is to hold on to your goal, do all you can, and trust in Allah.' },
  },
  facts: [
    { icon: 'star', label: { ar: 'الصفة', en: 'Trait' }, value: { ar: 'العزم', en: 'Resolve' } },
    { icon: 'calendar', label: { ar: 'القرن', en: 'Century' }, value: { ar: 'الأول الهجري', en: '1st century AH' } },
    { icon: 'flag', label: { ar: 'المكان', en: 'Place' }, value: { ar: 'المغرب والأندلس', en: 'The Maghreb and al-Andalus' } },
  ],
  story: [
    {
      icon: 'sunrise',
      title: { ar: 'فتى من شمال أفريقيا', en: 'A boy from North Africa' },
      text: {
        ar: 'نشأ طارق بن زياد في شمال أفريقيا، في القرن الأول الهجري، أيام الدولة الأموية. يُقال إنه وُلد نحو سنة 50 هـ، ولا يعرف المؤرخون السنة على وجه اليقين. لكنهم يعرفون جيداً ما صنعه بعد ذلك.',
        en: 'Tariq ibn Ziyad grew up in North Africa in the first century of the Hijra, under the Umayyads. He is said to have been born around 50 AH; historians are not certain of the year. What he did next, they know well.',
      },
    },
    {
      icon: 'scroll',
      title: { ar: 'والي طنجة', en: 'Governor of Tangier' },
      text: {
        ar: 'وثق به القائد موسى بن نصير، فجعله والياً على مدينة طنجة نحو سنة 89 هـ. وطنجة مدينة على مضيق ضيّق، وفي اليوم الصافي ترى من شاطئها أرضاً أخرى خلف البحر: الأندلس.',
        en: 'The commander Musa ibn Nusayr trusted him and made him governor of Tangier around 89 AH. Tangier stands on a narrow strait; on a clear day you can see another land across the water: al-Andalus.',
      },
    },
    {
      icon: 'ship',
      title: { ar: 'عبور البحر', en: 'Crossing the sea' },
      text: {
        ar: 'في شهر رجب سنة 92 هـ عبر طارق المضيق ومعه نحو 7000 جندي. نزل عند جبل كبير على الشاطئ، وما زال الجبل يحمل اسمه إلى اليوم: جبل طارق.',
        en: 'In Rajab 92 AH Tariq crossed the strait with about 7,000 men. He landed by a great rock on the shore, and it still carries his name today: Jabal Tariq — Gibraltar.',
      },
    },
    {
      icon: 'swords',
      title: { ar: 'معركة وادي لَكَّة', en: 'The battle of Wadi Lakka' },
      text: {
        ar: 'جمع لُذَريق ملك القوط جيشاً أكبر بكثير من جيش طارق. لم يتراجع طارق، ولم يتهوّر: أرسل يطلب المدد، فجاءه نحو 5000 جندي. ثم التقى الجيشان عند وادي لَكَّة، وجاء النصر في أواخر رمضان من السنة نفسها.',
        en: 'Roderic, king of the Visigoths, gathered an army far larger than Tariq’s. Tariq did not turn back, and he was not reckless: he asked for help, and about 5,000 more men came. The armies met at Wadi Lakka, and victory came in the last days of Ramadan that same year.',
      },
    },
    {
      icon: 'castle',
      title: { ar: 'الطريق إلى طُلَيطِلة', en: 'The road to Toledo' },
      text: {
        ar: 'سار طارق إلى مدينة إستِجة فانتصر فيها. ثم وزّع المهام: أرسل مُغيثاً الرومي إلى قرطبة، ومضى هو إلى طليطلة عاصمة القوط، فدخلها نحو سنة 93 هـ. القائد لا يعمل وحده.',
        en: 'Tariq marched to Écija and won there. Then he shared out the work: he sent Mughith al-Rumi to Córdoba and went on himself to Toledo, the Visigoth capital, entering it around 93 AH. A leader does not work alone.',
      },
    },
    {
      icon: 'moon',
      title: { ar: 'نهاية الرحلة', en: 'The end of the journey' },
      text: {
        ar: 'لحق به موسى بن نصير، ثم استدعاهما الخليفة الوليد بن عبد الملك إلى دمشق نحو سنة 95 هـ. لا تحكي الكتب كثيراً عن سنواته الأخيرة، ويُقال إنه تُوفي نحو سنة 102 هـ. عُرف طارق بأنه «فاتح الأندلس»، وبقي اسمه على الجبل.',
        en: 'Musa ibn Nusayr joined him, and then the caliph al-Walid called them both to Damascus around 95 AH. The books say little about his last years; he is said to have died around 102 AH. He is remembered as “the opener of al-Andalus”, and his name is still on the mountain.',
      },
    },
  ],
  didYouKnow: [
    { ar: 'كلمة Gibraltar في اللغات الأوروبية أصلها عربي: «جبل طارق».', en: 'The word “Gibraltar” comes from Arabic: Jabal Tariq, “Tariq’s mountain”.' },
    { ar: 'المضيق بين المغرب والأندلس ضيّق جداً: نحو 14 كيلومتراً في أضيق مكان.', en: 'The strait between Morocco and Spain is only about 14 km wide at its narrowest.' },
    { ar: 'بقي للمسلمين حكم في الأندلس قرابة 800 سنة، حتى سقوط غرناطة سنة 897 هـ.', en: 'Muslim rule lasted in al-Andalus for nearly 800 years, until Granada fell in 897 AH (1492).' },
  ],
  identity: [
    { id: 'name', icon: 'user', label: { ar: 'الاسم', en: 'Name' }, options: [{ ar: 'طارق بن زياد', en: 'Tariq ibn Ziyad' }, { ar: 'موسى بن نصير', en: 'Musa ibn Nusayr' }, { ar: 'مُغيث الرومي', en: 'Mughith al-Rumi' }], hint: { ar: 'الجبل ما زال يحمل اسمه.', en: 'The mountain still carries his name.' } },
    { id: 'title', icon: 'crown', label: { ar: 'اللقب', en: 'Known as' }, options: [{ ar: 'فاتح الأندلس', en: 'Opener of al-Andalus' }, { ar: 'فاتح مصر', en: 'Opener of Egypt' }, { ar: 'فاتح القسطنطينية', en: 'Opener of Constantinople' }], hint: { ar: 'أي أرض عبر إليها البحر؟', en: 'Which land did he cross the sea to?' } },
    { id: 'place', icon: 'flag', label: { ar: 'المكان', en: 'Place' }, options: [{ ar: 'المغرب والأندلس', en: 'The Maghreb and al-Andalus' }, { ar: 'الهند والسند', en: 'India and Sindh' }, { ar: 'العراق وفارس', en: 'Iraq and Persia' }], hint: { ar: 'كان والياً على طنجة.', en: 'He was governor of Tangier.' } },
    { id: 'era', icon: 'calendar', label: { ar: 'الفترة الزمنية', en: 'Era' }, options: [{ ar: 'الدولة الأموية', en: 'The Umayyad state' }, { ar: 'الدولة العباسية', en: 'The Abbasid state' }, { ar: 'الدولة العثمانية', en: 'The Ottoman state' }], hint: { ar: 'ارجع إلى أول القصة: القرن الأول الهجري.', en: 'Go back to the start of the story: the first century AH.' } },
    { id: 'birth', icon: 'sunrise', label: { ar: 'الميلاد', en: 'Born' }, options: [{ ar: 'نحو 50 هـ', en: 'around 50 AH' }, { ar: 'نحو 150 هـ', en: 'around 150 AH' }, { ar: 'نحو 550 هـ', en: 'around 550 AH' }], hint: { ar: 'في القرن الأول الهجري، يعني قبل سنة 100.', en: 'In the first century AH — so before the year 100.' } },
    { id: 'death', icon: 'moon', label: { ar: 'الوفاة', en: 'Died' }, options: [{ ar: 'نحو 102 هـ', en: 'around 102 AH' }, { ar: 'نحو 92 هـ', en: 'around 92 AH' }, { ar: 'نحو 202 هـ', en: 'around 202 AH' }], hint: { ar: 'بعد العبور بنحو عشر سنين.', en: 'About ten years after the crossing.' } },
    { id: 'deed', icon: 'trophy', label: { ar: 'أشهر إنجاز', en: 'Greatest deed' }, options: [{ ar: 'قاد العبور إلى الأندلس وفتحها', en: 'Led the crossing and opened al-Andalus' }, { ar: 'بنى مدينة القاهرة', en: 'Built the city of Cairo' }, { ar: 'رسم أول خريطة للعالم', en: 'Drew the first map of the world' }], hint: { ar: 'فكّر في رجب ورمضان سنة 92 هـ.', en: 'Think of Rajab and Ramadan, 92 AH.' } },
  ],
  map: {
    full: { lon: -5, lat: 38.4, span: 10 },
    print: { lon: -5, lat: 37.7, span: 10.5 },
    places: [
      { id: 'tangier', name: { ar: 'طنجة', en: 'Tangier' }, lon: -5.8, lat: 35.767, side: 'bottom' },
      { id: 'ceuta', name: { ar: 'سبتة', en: 'Ceuta' }, lon: -5.316, lat: 35.889, side: 'end' },
      { id: 'gibraltar', name: { ar: 'جبل طارق', en: 'Gibraltar' }, lon: -5.35, lat: 36.14, side: 'end' },
      { id: 'lakka', name: { ar: 'وادي لَكَّة', en: 'Wadi Lakka' }, lon: -5.95, lat: 36.42, side: 'top' },
      { id: 'malaga', name: { ar: 'مالَقة', en: 'Málaga' }, lon: -4.42, lat: 36.72, side: 'top' },
      { id: 'ecija', name: { ar: 'إستِجة', en: 'Écija' }, lon: -5.08, lat: 37.54, side: 'bottom' },
      { id: 'cordoba', name: { ar: 'قرطبة', en: 'Córdoba' }, lon: -4.78, lat: 37.89, side: 'top' },
      { id: 'seville', name: { ar: 'إشبيلية', en: 'Seville' }, lon: -5.98, lat: 37.39, side: 'start' },
      { id: 'granada', name: { ar: 'غرناطة', en: 'Granada' }, lon: -3.6, lat: 37.18, side: 'bottom' },
      { id: 'toledo', name: { ar: 'طُلَيطِلة', en: 'Toledo' }, lon: -4.02, lat: 39.86, side: 'top' },
      { id: 'lisbon', name: { ar: 'لشبونة', en: 'Lisbon' }, lon: -9.14, lat: 38.72, side: 'top' },
      { id: 'merida', name: { ar: 'ماردة', en: 'Mérida' }, lon: -6.34, lat: 38.92, side: 'top' },
    ],
    stations: [
      {
        place: 'tangier', icon: 'scroll', view: { lon: -5.4, lat: 36.05, span: 3 }, choices: ['tangier', 'ceuta', 'malaga'],
        clue: { ar: 'من هنا تبدأ الرحلة: المدينة التي كان طارق والياً عليها، على ساحل المغرب.', en: 'The journey starts here: the city Tariq governed, on the coast of Morocco.' },
        year: { ar: 'نحو 89 هـ', en: 'around 89 AH' },
        fact: { ar: 'طنجة! من شاطئها يُرى ساحل الأندلس في اليوم الصافي.', en: 'Tangier! On a clear day you can see the coast of al-Andalus from here.' },
      },
      {
        place: 'gibraltar', icon: 'ship', view: { lon: -5.4, lat: 36.05, span: 3 }, choices: ['gibraltar', 'ceuta', 'malaga', 'lakka'],
        clue: { ar: 'اعبر المضيق! أين نزل طارق وجيشه؟ المكان يحمل اسمه.', en: 'Cross the strait! Where did Tariq and his army land? The place carries his name.' },
        year: { ar: 'رجب 92 هـ', en: 'Rajab 92 AH' },
        fact: { ar: 'جبل طارق! نزل هنا ومعه نحو 7000 جندي.', en: 'Gibraltar! He landed here with about 7,000 men.' },
      },
      {
        place: 'lakka', icon: 'swords', view: { lon: -5.4, lat: 36.05, span: 3 }, choices: ['lakka', 'ceuta', 'malaga'],
        clue: { ar: 'اتجه إلى الشمال الغربي: هناك وقعت المعركة الكبرى مع جيش لُذَريق.', en: 'Head north-west: the great battle with Roderic’s army was fought there.' },
        year: { ar: 'رمضان 92 هـ', en: 'Ramadan 92 AH' },
        fact: { ar: 'وادي لَكَّة، قرب مدينة شذونة. جاء النصر في أواخر رمضان.', en: 'Wadi Lakka, near Medina Sidonia. Victory came in the last days of Ramadan.' },
      },
      {
        place: 'ecija', icon: 'flag', view: { lon: -5, lat: 37.2, span: 4 }, choices: ['ecija', 'cordoba', 'seville', 'granada'],
        clue: { ar: 'مدينة بين إشبيلية وقرطبة، انتصر فيها طارق ثم وزّع جيشه.', en: 'A city between Seville and Córdoba where Tariq won, then divided his army.' },
        year: { ar: '92 هـ', en: '92 AH' },
        fact: { ar: 'إستِجة! من هنا أرسل مُغيثاً الرومي إلى قرطبة، وأكمل هو طريقه.', en: 'Écija! From here he sent Mughith al-Rumi to Córdoba and went on himself.' },
      },
      {
        place: 'toledo', icon: 'castle', view: { lon: -5, lat: 38.4, span: 10 }, choices: ['toledo', 'lisbon', 'merida'],
        clue: { ar: 'إلى قلب البلاد: عاصمة القوط، في وسط الأندلس.', en: 'To the heart of the land: the Visigoth capital, in the middle of al-Andalus.' },
        year: { ar: 'نحو 93 هـ', en: 'around 93 AH' },
        fact: { ar: 'طُلَيطِلة! وبعدها استُدعي طارق إلى دمشق، بعيداً جداً إلى الشرق من هذه الخريطة.', en: 'Toledo! Later Tariq was called to Damascus, far to the east of this map.' },
      },
    ],
  },
  timeline: [
    { id: 'tangier', icon: 'scroll', title: { ar: 'صار والياً على طنجة', en: 'Became governor of Tangier' }, year: { ar: 'نحو 89 هـ', en: '~89 AH' } },
    { id: 'cross', icon: 'ship', title: { ar: 'عبر البحر إلى الأندلس', en: 'Crossed the sea to al-Andalus' }, year: { ar: 'رجب 92 هـ', en: 'Rajab 92 AH' } },
    { id: 'battle', icon: 'swords', title: { ar: 'انتصر في معركة وادي لَكَّة', en: 'Won the battle of Wadi Lakka' }, year: { ar: 'رمضان 92 هـ', en: 'Ramadan 92 AH' } },
    { id: 'toledo', icon: 'castle', title: { ar: 'دخل طليطلة عاصمة القوط', en: 'Entered Toledo, the Visigoth capital' }, year: { ar: 'نحو 93 هـ', en: '~93 AH' } },
    { id: 'damascus', icon: 'moon', title: { ar: 'استدعاه الخليفة إلى دمشق', en: 'Called to Damascus by the caliph' }, year: { ar: 'نحو 95 هـ', en: '~95 AH' } },
  ],
  detective: [
    { text: { ar: 'جبل طارق سُمّي على اسم طارق بن زياد.', en: 'Gibraltar is named after Tariq ibn Ziyad.' }, established: true, why: { ar: 'نعم. نزل عنده بجيشه، وبقي الاسم إلى اليوم.', en: 'Yes. He landed there with his army, and the name has stayed.' } },
    { text: { ar: 'أحرق طارق السفن حتى لا يعود الجنود.', en: 'Tariq burned the ships so his men could not go back.' }, established: false, why: { ar: 'حكاية مشهورة، لكن أول من كتبها عاش بعد طارق بأكثر من 400 سنة ولم يذكر من أين أخذها.', en: 'A famous tale, but the first person to write it lived more than 400 years after Tariq and did not say where he got it.' } },
    { text: { ar: 'انتصر المسلمون في وادي لَكَّة في شهر رمضان.', en: 'The victory at Wadi Lakka came in Ramadan.' }, established: true, why: { ar: 'نعم. ذكر المؤرخ ابن الأثير أنها انتهت قبل نهاية رمضان بليلتين.', en: 'Yes. The historian Ibn al-Athir says it ended two nights before the end of Ramadan.' } },
    { text: { ar: 'قال طارق لجنوده: «البحر من ورائكم والعدو أمامكم».', en: 'Tariq told his men: “The sea is behind you and the enemy before you.”' }, established: false, why: { ar: 'خطبة جميلة ومشهورة، لكنها لا توجد في أقدم كتب الفتوح، واختلف الباحثون: هل قالها فعلاً؟', en: 'A beautiful, famous speech, but it is not in the oldest books, and scholars disagree about whether he said it.' } },
    { text: { ar: 'عمل طارق مع قادة آخرين ولم يفعل كل شيء وحده.', en: 'Tariq worked with other commanders; he did not do it all alone.' }, established: true, why: { ar: 'نعم. طلب المدد من موسى بن نصير، وأرسل مُغيثاً الرومي إلى قرطبة.', en: 'Yes. He asked Musa ibn Nusayr for help and sent Mughith al-Rumi to Córdoba.' } },
  ],
  words: [
    { word: { ar: 'عزيمة', en: 'Resolve' }, meaning: { ar: 'الثبات على الهدف وعدم التراجع', en: 'Holding on to a goal without giving up' } },
    { word: { ar: 'والٍ', en: 'Governor' }, meaning: { ar: 'المسؤول عن مدينة أو منطقة', en: 'The person in charge of a city or region' } },
    { word: { ar: 'مضيق', en: 'Strait' }, meaning: { ar: 'ممر بحري ضيّق بين أرضين', en: 'A narrow passage of sea between two lands' } },
    { word: { ar: 'مَدَد', en: 'Reinforcements' }, meaning: { ar: 'جنود يأتون للمساعدة', en: 'Soldiers who come to help' } },
  ],
  challenge: [
    { icon: 'target', text: { ar: 'أنهيت مهمة كنت أؤجّلها.', en: 'I finished a task I had been putting off.' } },
    { icon: 'mountain', text: { ar: 'لم أستسلم عند أول صعوبة.', en: 'I did not give up at the first difficulty.' } },
    { icon: 'plant', text: { ar: 'بدأت شيئاً جديداً.', en: 'I started something new.' } },
    { icon: 'hand', text: { ar: 'شجّعت صديقاً أو ساعدت شخصاً.', en: 'I encouraged a friend or helped someone.' } },
    { icon: 'trophy', text: { ar: 'أكملت هدفي حتى النهاية.', en: 'I saw my goal through to the end.' } },
  ],
  reflection: { ar: 'لا تنتظر الظروف المثالية، اصنع عزيمتك وابدأ الرحلة.', en: 'Do not wait for perfect conditions. Build your resolve and begin.' },
  editorial: [
    { ar: 'لا يُكتب أن طارقاً «أحرق السفن» كحقيقة. أول من ذكرها الإدريسي بعد أكثر من أربعة قرون وبلا سند. مكانها نشاط «المحقّق الصغير».', en: 'Never print the burning of the ships as fact; it belongs in the “detective” activity.' },
    { ar: 'خطبة «أين المفر» تُقدَّم بصيغة «يُنسب إليه»، لا بصيغة «قال».', en: 'Present the speech as “attributed to him”.' },
    { ar: 'لا يُكتب مكان ميلاد محدد. طرطوشة مدينة في شرق الأندلس، ولا يصح أن تكون مولده.', en: 'Do not state a birthplace. Tortosa is in eastern Spain and cannot be right.' },
    { ar: 'الأندلس على الخريطة هي شبه الجزيرة نفسها (إسبانيا والبرتغال اليوم)، وليست جنوب شرق المتوسط.', en: 'On the map, al-Andalus is the Iberian peninsula.' },
    { ar: 'ترتيب الأحداث: طنجة، ثم العبور، ثم وادي لَكَّة، ثم طليطلة، ثم دمشق. المعركة بعد العبور وليست قبله.', en: 'Order: Tangier, crossing, Wadi Lakka, Toledo, Damascus.' },
    { ar: 'الذي دخل قرطبة هو مُغيث الرومي بإرسال من طارق.', en: 'Córdoba was entered by Mughith al-Rumi, sent by Tariq.' },
    { ar: 'النسر المرسوم على الشراع في الغلاف الجديد زخرفة من الرسام، ولا نعرف له أصلاً. الأسلم شراع بلا رمز.', en: 'The eagle on the sail is the artist’s invention; a plain sail is safer.' },
    { ar: 'السنوات المكتوب معها «نحو» تبقى معها كلمة «نحو» في التصميم.', en: 'Keep the word “around” wherever a year carries it.' },
  ],
  sources: [
    { claim: 'نحو 7000 جندي ثم مدد حتى نحو 12000', certainty: 'agreed', from: 'ابن الأثير، الكامل في التاريخ، سنة 92. وفي روايات أخرى أعداد أقل.' },
    { claim: 'العبور في رجب 92 هـ', certainty: 'approx', from: 'المشهور في الدراسات الحديثة، ومن المصادر من يقول رمضان 92.' },
    { claim: 'انتهاء معركة وادي لَكَّة لليلتين بقيتا من رمضان 92 هـ', certainty: 'agreed', from: 'ابن الأثير، الكامل في التاريخ، سنة 92.' },
    { claim: 'موضع وادي لَكَّة قرب شذونة', certainty: 'approx', from: 'المكان الدقيق مختلف فيه بين الباحثين. النقطة على الخريطة تقريبية.' },
    { claim: 'إستِجة، وإرسال مغيث الرومي إلى قرطبة', certainty: 'agreed', from: 'ابن الأثير، الكامل في التاريخ، سنة 92.' },
    { claim: 'دخول طليطلة نحو 93 هـ', certainty: 'approx', from: 'بين أواخر 92 وسنة 93 بحسب المصدر.' },
    { claim: 'ولاية طنجة نحو 89 هـ', certainty: 'approx', from: 'دراسات حديثة. أصل الولاية متفق عليه، والسنة تقريبية.' },
    { claim: 'الاستدعاء إلى دمشق نحو 95 هـ', certainty: 'approx', from: 'بين 95 و96 هـ، قرب وفاة الخليفة الوليد سنة 96.' },
    { claim: 'الميلاد نحو 50 هـ والوفاة نحو 102 هـ', certainty: 'disputed', from: 'لا يوجد نص قديم يحسمهما. الميلاد بين 50 و57، والوفاة 101 أو 102.' },
    { claim: 'حرق السفن', certainty: 'disputed', from: 'الإدريسي (القرن السادس الهجري) أول من ذكرها، بلا سند.' },
    { claim: 'خطبة «أين المفر»', certainty: 'disputed', from: 'لا ترد عند ابن عبد الحكم ولا البلاذري ولا ابن الأثير، وترد في كتب متأخرة.' },
  ],
};
