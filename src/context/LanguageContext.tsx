'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';

export type Lang = 'ar' | 'en';

const translations = {
  ar: {
    // Nav
    'nav.home': 'الرئيسية',
    'nav.shop': 'المتجر',
    'nav.about': 'من نحن',
    'nav.contact': 'اتصل بنا',
    'nav.cart': 'عربة التسوق',
    'header.promo': 'ⓘ خصم حصري على جميع المنتجات لفترة محدودة',

    // Home
    'home.hero.title': 'مسلم ليدر',
    'home.hero.subtitle': 'معاً نبني قادة الغد',
    'home.hero.desc': 'منتجات تربوية وتعليمية للأطفال والأسرة المسلمة — ألعاب، كتب، قصص، أدوات قرآن وأكثر',
    'home.hero.shopNow': 'تسوق الآن',
    'home.hero.aboutUs': 'من نحن',
    'home.categories.title': 'تصفح الفئات',
    'home.featured.title': 'منتجاتنا المميزة',
    'home.featured.viewAll': 'عرض الكل ←',
    'home.why.title': 'لماذا مسلم ليدر؟',
    'home.why.quality.title': 'جودة عالية',
    'home.why.quality.desc': 'كل منتج مصنوع من مواد فاخرة ومراجعته دقيقة لضمان أعلى جودة',
    'home.why.content.title': 'محتوى هادف',
    'home.why.content.desc': 'منتجات مستوحاة من قيم الإسلام لتربية جيل متميز ومتوازن',
    'home.why.delivery.title': 'توصيل سريع',
    'home.why.delivery.desc': 'نوصل لمصر والخليج والجاليات المسلمة حول العالم',
    'home.all.title': 'جميع المنتجات',
    'home.all.viewAll': 'عرض الكل ←',
    'home.all.cta': 'عرض كل المنتجات',

    // About
    'about.title': 'من نحن',
    'about.subtitle': 'نعرّفك بمسلم ليدر ورسالتنا',
    'about.hero.text': 'هدفنا الأسمى هو تقديم القيم الإسلامية للجيل المسلم، وتنشئته على حب الإسلام وتعليمه ما ينفعه في دينه ودنياه في إطار ممتع وشيق. شغفنا هو تطوير أفكار ممتعة للأطفال من كل الأعمار ليتعلمو ويتمتعوا. لذا نعمل جاهدين على أن نقدم منتجات بتصميمات تساعد المربين على تزويد أطفالهم بما ينفعهم من علم وآداب إسلامية قيمة، ليخرج جيل إسلامي صالح قويم في بيئة طبيعية وممتعة.',
    'about.vision.title': 'الرؤية',
    'about.vision.text': 'اعداد جيل مسلم واعي بكل ما يدور حوله ... جيل يفهم نفسه جيدًا فلا يستخف بعقله السفهاء. وهو في ذاك على علم بمبادئ وأساسيات كل علم من العلوم الشرعية .. جيل ارتقى في علوم الدنيا فلا يتكبر عليه الجهلاء .. وهو في ذاك معتز بهويته الإسلامية .. ليس لديه حرج في إظهار شعائر دينه.',
    'about.mission.title': 'الرسالة',
    'about.mission.text': 'تقديم التراث الإسلامي الديني والتربوي بصورة تتلائم مع طبيعة العصر، لتزويد المربيين والمعلمين بمواد ووسائل تعينهم على مهمتهم السامية.',
    'about.goal.title': 'الهدف',
    'about.goal.text': 'تسعى مؤسسة مسلم ليدر إلى بناء الطفل المسلم ثقافيًا وفكريًا من خلال منتجات مبتكرة تتماشى مع قيمنا وأخلاقنا وهويتنا. نبتكر منتجات تبني الفكر والقيم، وتُعزّز الهوية الإسلامية، وتجمع الأسرة حول تجربة تربوية ممتعة — لنصل إلى المسلمين في العالم العربي وحول العالم.',
    'about.features.title': 'بماذا نتميز؟',
    'about.feat1': 'الإهتمام بالتصاميم والرسومات التوضيحية لتعزيز الفهم وإيصال المعلومات، إلى جانب تطويع تكنولوجيا الذكاء الاصطناعي لإنتاج رسومات جذابة.',
    'about.feat2': 'مواكبة التكنولوجيا، عن طريق عمل تطبيقات هاتف لبعض المنتجات وتوظيف تكنولوجيا الواقع المعزز في بعض الألعاب.',
    'about.feat3': 'بساطة الجوانب الموضوعية والتوقف عند بديهيات الدين وما هو متعارف عليه، إلى جانب عدم الانحياز لأي فكر سياسي أو طائفة دينية.',
    'about.feat4': 'تنوع المنتجات بين رقمية ومطبوعة، بين كتب وألعاب، للصغار والكبار، فنحن نستهدف جميع أفراد الأسرة بوسائل متنوعة.',
    'about.products.title': 'منتجاتنا',
    'about.prod1.title': 'الكتب والروايات',
    'about.prod1.desc': 'تتميز الكتب والمؤلفات في مسلم ليدر بتقديم العلوم والأفكار المعقدة بأسلوب روائي شيق مع الاهتمام بالتمثيل البصري للمعلومات، لتسهيل إيصال الفكرة والمعلومة.',
    'about.prod2.title': 'قصص الأطفال',
    'about.prod2.desc': 'تهتم مسلم ليدر بتقديم قصص هادفة للأطفال بطريقة تربوية غايتها غرس المعاني الإيمانية والأخلاقية لدى الأطفال، وتوجيه الآباء نحو كيفية تحسين سلوكيات أبنائهم.',
    'about.prod3.title': 'ألعاب تعليمية ورقية',
    'about.prod3.desc': 'لمزيد من الدفئ الأسري عنت مسلم ليدر بتصميم ألعاب وكروت تعليمية ورقية يتفاعل فيها أفراد الأسرة سويًا. تتميز الألعاب بأنها تجمع بين التعلم والمرح وذكر الله.',
    'about.prod4.title': 'أدوات القرآن',
    'about.prod4.desc': 'اهتمت مسلم ليدر بتطوير وسائل تعلم القرآن بشكل مناسب للأطفال، غرضها تحبيب الأطفال في كتاب الله وتسهيل تعلمه.',
    'about.prod5.title': 'أدوات مكتبية',
    'about.prod5.desc': 'قامت مسلم ليدر بتصميم أدوات مكتبية غايتها خلق بية علمية للطفل تتسم بمظهر إسلامي وذلك بديلًا عن الرسومات الغربية التي تتناافى مع الثقافة والتربية الإسلامية.',
    'about.prod6.title': 'الملابس والشنط',
    'about.prod6.desc': 'خط ملابس وحقائب خاص بمسلم ليدر يلتزم بمعايير الاحتشام والجودة وزهاء الألوان، يحمل رسائل البراند ويجعل الطفل فخوراً بهويته في مظهره ومتعلقاته.',
    'about.tangible.title': 'لماذا المنتج الملموس؟',
    'about.tangible.text': 'الطفل يتعلم ويتشرّب القيم بحواسه: كتاب يمسكه، لعبة يلعبها مع أسرته، مفكرة يكتب فيها بيده. المنتج الملموس يبقى في بيت الأسرة سنوات ويُرى ويُهدى ويُتوارث — فيتحول كل منتج إلى سفير دائم للرسالة. كما أنه يقلل وقت الشاشات ويعيد اللعب والقراءة الحقيقية إلى يوم الطفل، وهو ما يبحث عنه الوالدان اليوم تحديدًا.',
    'about.catalog.title': 'كتالوج المنتجات',
    'about.catalog.desc': 'تصفح كتالوجنا الكامل للتعرف على جميع منتجاتنا التعليمية الإسلامية المميزة.',
    'about.catalog.preview': '👁️ معاينة الكتالوج',
    'about.catalog.download': '⬇️ تحميل الكتالوج',
    'about.val1.title': 'القرآن والسنة',
    'about.val1.desc': 'كل منتجاتنا مستوحاة من قيم الإسلام الصحيح وتعاليمه',
    'about.val2.title': 'التعلم بالمتعة',
    'about.val2.desc': 'نصمم منتجات تجعل التعلم تجربة ممتعة ومشوقة للطفل',
    'about.val3.title': 'الأسرة أولاً',
    'about.val3.desc': 'نهتم بتقوية الروابط الأسرية وتحفيز الحوار البناء بين الأجيال',
    'about.brand.title': 'معاً نبني قادة الغد',
    'about.brand.text': 'بدأت مسلم ليدر برؤية بسيطة: توفير بديل أصيل للمنتجات التربوية التي تحترم هوية أطفالنا وثقافتنا الإسلامية. اليوم، نفخر بمجموعة منتجات متنوعة تخدم الأطفال والآباء والأمهات على حدٍّ سواء.',
    'about.cta': 'اكتشف منتجاتنا',

    // Contact
    'contact.title': 'اتصل بنا',
    'contact.subtitle': 'نحن هنا للمساعدة — تواصل معنا في أي وقت',
    'contact.info.title': 'بياناتنا',
    'contact.info.email.label': 'البريد الإلكتروني',
    'contact.info.phone.label': 'الهاتف / واتساب',
    'contact.info.address.label': 'العنوان',
    'contact.info.address.value': 'مصر',
    'contact.hours.title': 'ساعات العمل',
    'contact.hours.text': 'السبت – الخميس: 9 صباحاً – 6 مساءً\nالجمعة: مغلق',
    'contact.form.title': 'أرسل رسالة',
    'contact.form.name': 'الاسم',
    'contact.form.name.ph': 'اسمك الكامل',
    'contact.form.email': 'البريد الإلكتروني',
    'contact.form.phone': 'رقم الهاتف (اختياري)',
    'contact.form.phone.ph': '01xxxxxxxxx',
    'contact.form.message': 'الرسالة',
    'contact.form.message.ph': 'اكتب رسالتك هنا...',
    'contact.form.submit': 'إرسال الرسالة',
    'contact.success.title': 'تم إرسال رسالتك!',
    'contact.success.text': 'سنرد عليك في أقرب وقت ممكن.',

    // Shop
    'shop.title': 'المتجر',
    'shop.subtitle': 'اكتشف جميع منتجاتنا التربوية والتعليمية',
    'shop.search.ph': 'ابحث عن منتج...',
    'shop.results': 'منتج',
    'shop.empty': 'لا توجد منتجات تطابق بحثك',

    // Cart
    'cart.empty.title': 'عربة التسوق فارغة',
    'cart.empty.desc': 'لم تضف أي منتجات بعد',
    'cart.empty.cta': 'تسوق الآن',
    'cart.title': 'عربة التسوق',
    'cart.delete': 'حذف',
    'cart.clearAll': 'مسح الكل',
    'cart.summary.title': 'ملخص الطلب',
    'cart.summary.subtotal': 'المجموع الفرعي',
    'cart.summary.shipping': 'الشحن',
    'cart.summary.total': 'الإجمالي',
    'cart.currency': 'ج.م',
    'cart.checkout': 'إتمام الشراء',
    'cart.continue': '← متابعة التسوق',

    // Footer
    'footer.tagline': 'معاً نبني قادة الغد — منتجات تربوية وتعليمية للأطفال والأسرة المسلمة',
    'footer.quickLinks': 'روابط سريعة',
    'footer.contactUs': 'تواصل معنا',
    'footer.copyright': 'مسلم ليدر — جميع الحقوق محفوظة',

    // Product Card / Detail
    'product.outOfStock': 'نفذ المخزون',
    'product.addToCart': 'أضف للسلة',
    'product.unavailable': 'غير متاح',
    'product.inStock': 'متوفر في المخزون',
    'product.added': '✓ تم الإضافة!',
    'product.comingSoon': 'قريباً',
    'product.notifyMe': 'أبلغني عند التوفر',
    'product.notifyModal.title': 'أبلغني عند توفر المنتج',
    'product.notifyModal.name': 'الاسم (اختياري)',
    'product.notifyModal.email': 'البريد الإلكتروني',
    'product.notifyModal.phone': 'رقم واتساب',
    'product.notifyModal.chooseMethod': 'اختر طريقة التواصل',
    'product.notifyModal.byEmail': 'بريد إلكتروني',
    'product.notifyModal.byWhatsapp': 'واتساب',
    'product.notifyModal.send': 'أبلغني',
    'product.notifyModal.sending': 'جارٍ الإرسال...',
    'product.notifyModal.success': 'تم! سنُبلغك عند توفر المنتج.',
    'product.notifyModal.error': 'حدث خطأ، يرجى المحاولة مرة أخرى.',
    'product.notifyModal.fillField': 'يرجى إدخال بريدك الإلكتروني أو رقم واتساب.',
    'invoice.loading': 'جاري تحميل الفاتورة...',
    'invoice.print': 'طباعة / تحميل PDF',
    'invoice.close': 'إغلاق',
    'invoice.title': 'فاتورة الطلب',
    'invoice.products': 'المنتجات',
    'invoice.subtotal': 'المجموع الفرعي',
    'invoice.discount': 'خصم',
    'invoice.shipping': 'الشحن',
    'invoice.free': 'مجاني',
    'invoice.total': 'الإجمالي',
    'invoice.customer': 'بيانات العميل',
    'invoice.address': 'عنوان الشحن',
    'invoice.payment': 'وسيلة الدفع',
    'invoice.notes': 'ملاحظات',
    'invoice.notfound': 'الطلب غير موجود',
    'invoice.error': 'حدث خطأ في تحميل الطلب',
    'invoice.pay.cod': 'الدفع عند الاستلام',
    'invoice.pay.card': 'بطاقة ائتمان (PayPal)',
    'invoice.footer': 'نظام إدارة الطلبات',
    'invoice.thanks': 'جزاك الله خيرًا',
    // Wishlist
    'wishlist.title': 'المفضلة',
    'wishlist.empty.title': 'قائمة المفضلة فارغة',
    'wishlist.empty.desc': 'لم تضف أي منتجات للمفضلة بعد',
    'wishlist.empty.cta': 'تسوق الآن',
    'wishlist.add': 'أضف للمفضلة',
    'wishlist.remove': 'إزالة من المفضلة',
    'wishlist.added': '✓ في المفضلة',
    'product.related': 'منتجات ذات صلة',
    'product.share': 'شارك المنتج',
    'product.share.copy': 'نسخ الرابط',
    'product.share.copied': 'تم النسخ!',
    // Review form
    'review.write': 'شارك تجربتك',
    'review.name': 'الاسم',
    'review.name.ph': 'اسمك الكريم',
    'review.rating': 'التقييم',
    'review.comment': 'التجربة',
    'review.comment.ph': 'شاركنا تجربتك مع المنتج...',
    'review.submit': 'إرسال تجربتك',
    'review.success': '🎉 شكراً لمشاركة تجربتك! ستظهر قريباً.',
    'review.required': 'يرجى ملء جميع الحقول واختيار تقييم',
    // Coupon
    'cart.coupon.label': 'كوبون خصم',
    'cart.coupon.ph': 'أدخل كود الخصم',
    'cart.coupon.apply': 'تطبيق',
    'cart.coupon.applied': '✓ تم تطبيق الخصم',
    'cart.coupon.invalid': 'كود الخصم غير صحيح',
    'cart.coupon.discount': 'خصم',

    // Categories
    'cat.all': 'الكل',
    'cat.الأدوات والمستلزمات الدراسية': 'الأدوات والمستلزمات الدراسية',
    'cat.القصص والكتب والروايات': 'القصص والكتب والروايات',
    'cat.الألعاب الورقية وتنمية المهارات': 'الألعاب الورقية وتنمية المهارات',
    'cat.الهدايا والمقتنيات': 'الهدايا والمقتنيات',
    'cat.أدوات تعليم القرآن': 'أدوات تعليم القرآن',
    'cat.قسم الملابس': 'قسم الملابس',

    // Tags
    'tag.أسرة': 'أسرة',
    'tag.أطفال': 'أطفال',
    'tag.ألواح': 'ألواح',
    'tag.أولاد': 'أولاد',
    'tag.إسلامي': 'إسلامي',
    'tag.إكسسوار': 'إكسسوار',
    'tag.إنفوجرافيك': 'إنفوجرافيك',
    'tag.إيمان': 'إيمان',
    'tag.بنات': 'بنات',
    'tag.تاريخ': 'تاريخ',
    'tag.تربوية': 'تربوية',
    'tag.تربية': 'تربية',
    'tag.تساؤلات': 'تساؤلات',
    'tag.تعليم': 'تعليم',
    'tag.تنظيم': 'تنظيم',
    'tag.حامل': 'حامل',
    'tag.حج': 'حج',
    'tag.حضانة': 'حضانة',
    'tag.رمضان': 'رمضان',
    'tag.شبهات': 'شبهات',
    'tag.شخصية': 'شخصية',
    'tag.صيام': 'صيام',
    'tag.طهارة': 'طهارة',
    'tag.عبادات': 'عبادات',
    'tag.فكر': 'فكر',
    'tag.قصص': 'قصص',
    'tag.كبار': 'كبار',
    'tag.كتب': 'كتب',
    'tag.مدرسة': 'مدرسة',
    'tag.مصحف': 'مصحف',
    'tag.نساء': 'نساء',
    'tag.هدية': 'هدية',
    'tag.والدين': 'والدين',
    'tag.أمهات': 'أمهات',
    'tag.بازل': 'بازل',
    'tag.بر': 'بر',
    'tag.حديث': 'حديث',
    'tag.دبوس': 'دبوس',
    'tag.شباب': 'شباب',
    'tag.شنطة': 'شنطة',
    'tag.صلاة': 'صلاة',
    'tag.فقه': 'فقه',
    'tag.فلسطين': 'فلسطين',
    'tag.قرآن': 'قرآن',
    'tag.قيادة': 'قيادة',
    'tag.لعبة': 'لعبة',
    'tag.مج': 'مج',
    'tag.مفكرة': 'مفكرة',

    // Library
    'library.title': 'المكتبة الرقمية',
    'library.subtitle': 'اقرأ، تعلّم، وانمُ',
    'library.desc': 'محتوى تربوي وثقافي لبناء قادة الغد | صالحون مصلحون',
    'library.search.ph': 'ابحث عن كتاب أو مؤلف...',
    'library.all': 'الكل',
    'library.sort.newest': 'الأحدث',
    'library.sort.popular': 'الأكثر قراءة',
    'library.sort.priceLow': 'السعر: من الأقل',
    'library.sort.priceHigh': 'السعر: من الأعلى',
    'library.empty': 'لا توجد كتب بعد',
    'library.noResults': 'لا توجد نتائج لـ',
    'library.clearFilters': 'مسح الفلاتر',
    'library.results': 'نتيجة',
    'library.freePages': 'ص مجانية',
    'library.free': 'مجاني',
    'library.notFound': 'الكتاب غير موجود',
    'library.backTo': '← العودة للمكتبة',
    'library.fullAccess': '✓ وصول كامل',
    'library.pages': 'صفحة',
    'library.freePagesLabel': 'مجانية',
    'library.readers': 'قارئ',
    'library.fullPrice': 'سعر النسخة الرقمية',
    'library.buyNow': 'اشترِ النسخة الرقمية الآن',
    'library.signIn': 'سجّل دخولك للشراء',
    'library.securePay': '✓ دفع آمن',
    'library.instantAccess': '✓ وصول فوري',
    'library.haveAccess': 'لديك وصول كامل لهذا الكتاب',
    'library.share': 'شارك الكتاب مع صديق',
    'library.backToLib': 'المكتبة',
    'library.readerTab': '📖 القارئ',
    'library.infoTab': 'ℹ️ معلومات',
    'library.uploading': 'ملف الكتاب قيد الرفع',
    'freeMedia.tab': '⬇️ وسائط مجانية',
    'freeMedia.title': 'وسائط مسلم ليدر المجانية',
    'freeMedia.desc': 'ملفات صوتية وصور تلوين وكتب PDF مجانية لك ولأطفالك',
    'freeMedia.download': 'تحميل',
    'freeMedia.empty': 'لا توجد وسائط متاحة حالياً',
    'freeMedia.mp3': 'ملف صوتي',
    'freeMedia.image': 'صورة تلوين',
    'freeMedia.pdf': 'ملف PDF',

    // Support system
    'support.requestBtn': 'طلب دعم السعر',
    'support.requestTitle': 'طلب دعم السعر',
    'support.requestSent': 'تم إرسال طلب الدعم — سيُراجع قريباً',
    'support.activeRequest': 'لديك طلب دعم نشط لهذا المنتج',
    'support.myRequests': 'طلبات الدعم',
    'support.sponsorTitle': 'أريد أن أتبرع بنسخ لمن يحتاجها',
    'support.sponsorDesc': 'ادعم شخصاً آخر بشراء نسخة من هذا المنتج',
    'support.sponsorImpact': 'أثر تبرعاتي',
  },
  en: {
    // Nav
    'nav.home': 'Home',
    'nav.shop': 'Shop',
    'nav.about': 'About Us',
    'nav.contact': 'Contact',
    'nav.cart': 'Cart',
    'header.promo': 'ⓘ Exclusive discount on all products for a limited time',

    // Home
    'home.hero.title': 'Moslim Leader',
    'home.hero.subtitle': "Together We Build Tomorrow's Leaders",
    'home.hero.desc': 'Educational & upbringing products for Muslim children and families — games, books, stories, Quran tools and more',
    'home.hero.shopNow': 'Shop Now',
    'home.hero.aboutUs': 'About Us',
    'home.categories.title': 'Browse Categories',
    'home.featured.title': 'Featured Products',
    'home.featured.viewAll': 'View All →',
    'home.why.title': 'Why Moslim Leader?',
    'home.why.quality.title': 'High Quality',
    'home.why.quality.desc': 'Every product is made from premium materials and carefully reviewed to ensure the highest quality',
    'home.why.content.title': 'Meaningful Content',
    'home.why.content.desc': 'Products inspired by Islamic values to raise a distinguished and balanced generation',
    'home.why.delivery.title': 'Fast Delivery',
    'home.why.delivery.desc': 'We deliver to Egypt, the Gulf, and Muslim communities worldwide',
    'home.all.title': 'All Products',
    'home.all.viewAll': 'View All →',
    'home.all.cta': 'View All Products',

    // About
    'about.title': 'About Us',
    'about.subtitle': 'Learn about Moslim Leader and our mission',
    'about.hero.text': 'Our ultimate goal is to present Islamic values to the Muslim generation, raising them with a love of Islam and teaching them what benefits them in their faith and worldly life — in a fun and engaging way. Our passion is developing enjoyable ideas for children of all ages so they can learn and have fun at the same time. That is why we work diligently to deliver products with designs that help educators provide their children with valuable Islamic knowledge and etiquette, nurturing a righteous Muslim generation in a natural and enjoyable environment.',
    'about.vision.title': 'Our Vision',
    'about.vision.text': 'To prepare a Muslim generation that is fully aware of everything happening around them — a generation that understands itself so well that no one can manipulate its mind. A generation grounded in the fundamentals of every Islamic science, advanced in worldly knowledge, yet proud of its Islamic identity and unashamed to practice its faith openly.',
    'about.mission.title': 'Our Mission',
    'about.mission.text': 'To present the Islamic religious and educational heritage in a manner that suits the nature of our era, equipping educators and teachers with materials and tools that support their noble mission.',
    'about.goal.title': 'Our Goal',
    'about.goal.text': 'Moslim Leader Foundation aims to build the Muslim child culturally and intellectually through innovative products that align with our values, ethics, and authentic Islamic identity. We innovate products that build thought and values, strengthen Islamic identity, and bring families together in an enjoyable educational experience — reaching Muslims across the Arab world and beyond.',
    'about.features.title': 'What Sets Us Apart?',
    'about.feat1': 'A strong focus on designs and illustrations to reinforce understanding and deliver information effectively, alongside leveraging AI technology to produce engaging visuals.',
    'about.feat2': 'Keeping pace with technology through dedicated mobile apps and the use of augmented reality (AR) in select educational games.',
    'about.feat3': 'Simple, clear content grounded in the fundamentals of the faith — without political bias or alignment with any religious sect.',
    'about.feat4': 'A diverse range of products — digital and print, books and games, for children and adults — targeting every member of the family through varied media.',
    'about.products.title': 'Our Products',
    'about.prod1.title': 'Books & Novels',
    'about.prod1.desc': 'Moslim Leader books present complex sciences and ideas in an engaging narrative style with rich visual representation to simplify delivery of knowledge.',
    'about.prod2.title': "Children's Stories",
    'about.prod2.desc': 'Purposeful stories designed to instill faith-based values and moral character in children, while guiding parents on improving their children\'s behavior.',
    'about.prod3.title': 'Educational Board Games',
    'about.prod3.desc': 'Educational cards and games that bring the whole family together — blending fun, learning, and the remembrance of Allah.',
    'about.prod4.title': 'Quran Learning Tools',
    'about.prod4.desc': 'Child-friendly tools designed to foster a love for the Holy Quran and make it easier for children to learn and memorize.',
    'about.prod5.title': 'Islamic Stationery',
    'about.prod5.desc': 'Stationery with an Islamic aesthetic — a wholesome alternative to Western-themed designs that conflict with Islamic culture and upbringing.',
    'about.prod6.title': 'Clothing & Bags',
    'about.prod6.desc': 'A Moslim Leader clothing and bags line committed to modesty, quality, and vibrant colors — carrying the brand message and letting every child wear their identity with pride in both their look and accessories.',
    'about.tangible.title': 'Why Tangible Products?',
    'about.tangible.text': 'Children absorb values through their senses: a book they hold, a game they play with family, a notebook they write in by hand. A tangible product stays in the home for years — seen, gifted, and passed on — making every product a lasting ambassador for the mission. It also reduces screen time and brings real play and reading back to the child\'s day, which is exactly what parents are looking for today.',
    'about.catalog.title': 'Product Catalog',
    'about.catalog.desc': 'Browse our full catalog to discover all our unique Islamic educational products.',
    'about.catalog.preview': '👁️ Preview Catalog',
    'about.catalog.download': '⬇️ Download Catalog',
    'about.val1.title': 'Quran & Sunnah',
    'about.val1.desc': 'All our products are inspired by the authentic values and teachings of Islam',
    'about.val2.title': 'Learning Through Fun',
    'about.val2.desc': 'We design products that make learning an enjoyable and engaging experience for children',
    'about.val3.title': 'Family First',
    'about.val3.desc': 'We focus on strengthening family bonds and encouraging constructive dialogue between generations',
    'about.brand.title': "Together We Build Tomorrow's Leaders",
    'about.brand.text': "Moslim Leader started with a simple vision: to provide an authentic alternative to educational products that respect our children's identity and Islamic culture. Today, we are proud of a diverse range of products serving children, fathers, and mothers alike.",
    'about.cta': 'Discover Our Products',

    // Contact
    'contact.title': 'Contact Us',
    'contact.subtitle': "We're here to help — reach out to us anytime",
    'contact.info.title': 'Our Details',
    'contact.info.email.label': 'Email',
    'contact.info.phone.label': 'Phone / WhatsApp',
    'contact.info.address.label': 'Address',
    'contact.info.address.value': 'Egypt',
    'contact.hours.title': 'Working Hours',
    'contact.hours.text': 'Saturday – Thursday: 9 AM – 6 PM\nFriday: Closed',
    'contact.form.title': 'Send a Message',
    'contact.form.name': 'Name',
    'contact.form.name.ph': 'Your full name',
    'contact.form.email': 'Email',
    'contact.form.phone': 'Phone Number (optional)',
    'contact.form.phone.ph': '+20 1xx xxx xxxx',
    'contact.form.message': 'Message',
    'contact.form.message.ph': 'Write your message here...',
    'contact.form.submit': 'Send Message',
    'contact.success.title': 'Message Sent!',
    'contact.success.text': 'We will get back to you as soon as possible.',

    // Shop
    'shop.title': 'Shop',
    'shop.subtitle': 'Discover all our educational and upbringing products',
    'shop.search.ph': 'Search for a product...',
    'shop.results': 'product(s)',
    'shop.empty': 'No products match your search',

    // Cart
    'cart.empty.title': 'Your cart is empty',
    'cart.empty.desc': "You haven't added any products yet",
    'cart.empty.cta': 'Shop Now',
    'cart.title': 'Shopping Cart',
    'cart.delete': 'Remove',
    'cart.clearAll': 'Clear All',
    'cart.summary.title': 'Order Summary',
    'cart.summary.subtotal': 'Subtotal',
    'cart.summary.shipping': 'Shipping',
    'cart.summary.total': 'Total',
    'cart.currency': 'EGP',
    'cart.checkout': 'Proceed to Checkout',
    'cart.continue': '→ Continue Shopping',

    // Footer
    'footer.tagline': "Together We Build Tomorrow's Leaders — Educational products for Muslim children and families",
    'footer.quickLinks': 'Quick Links',
    'footer.contactUs': 'Contact Us',
    'footer.copyright': 'Moslim Leader — All Rights Reserved',

    // Product Card / Detail
    'product.outOfStock': 'Out of Stock',
    'product.addToCart': 'Add to Cart',
    'product.unavailable': 'Unavailable',
    'product.inStock': 'In Stock',
    'product.added': '✓ Added!',
    'product.comingSoon': 'Coming Soon',
    'product.notifyMe': 'Notify Me When Available',
    'product.notifyModal.title': 'Notify Me When Available',
    'product.notifyModal.name': 'Name (optional)',
    'product.notifyModal.email': 'Email address',
    'product.notifyModal.phone': 'WhatsApp number',
    'product.notifyModal.chooseMethod': 'Choose contact method',
    'product.notifyModal.byEmail': 'Email',
    'product.notifyModal.byWhatsapp': 'WhatsApp',
    'product.notifyModal.send': 'Notify Me',
    'product.notifyModal.sending': 'Sending...',
    'product.notifyModal.success': 'Done! We will notify you when the product is available.',
    'product.notifyModal.error': 'Something went wrong, please try again.',
    'product.notifyModal.fillField': 'Please enter your email or WhatsApp number.',
    'invoice.loading': 'Loading invoice...',
    'invoice.print': 'Print / Download PDF',
    'invoice.close': 'Close',
    'invoice.title': 'Order Invoice',
    'invoice.products': 'Products',
    'invoice.subtotal': 'Subtotal',
    'invoice.discount': 'Discount',
    'invoice.shipping': 'Shipping',
    'invoice.free': 'Free',
    'invoice.total': 'Total',
    'invoice.customer': 'Customer Info',
    'invoice.address': 'Shipping Address',
    'invoice.payment': 'Payment Method',
    'invoice.notes': 'Notes',
    'invoice.notfound': 'Order not found',
    'invoice.error': 'Error loading order',
    'invoice.pay.cod': 'Cash on Delivery',
    'invoice.pay.card': 'Credit Card (PayPal)',
    'invoice.footer': 'Order Management System',
    'invoice.thanks': 'JazakAllah Khayran',
    // Wishlist
    'wishlist.title': 'Wishlist',
    'wishlist.empty.title': 'Your Wishlist is Empty',
    'wishlist.empty.desc': "You haven't saved any products yet",
    'wishlist.empty.cta': 'Shop Now',
    'wishlist.add': 'Add to Wishlist',
    'wishlist.remove': 'Remove',
    'wishlist.added': '✓ In Wishlist',
    'product.related': 'Related Products',
    'product.share': 'Share Product',
    'product.share.copy': 'Copy Link',
    'product.share.copied': 'Copied!',
    // Review form
    'review.write': 'Share Your Experience',
    'review.name': 'Name',
    'review.name.ph': 'Your name',
    'review.rating': 'Rating',
    'review.comment': 'Experience',
    'review.comment.ph': 'Share your experience with this product...',
    'review.submit': 'Share Experience',
    'review.success': '🎉 Thank you for sharing your experience! It will appear soon.',
    'review.required': 'Please fill all fields and select a rating',
    // Coupon
    'cart.coupon.label': 'Discount Coupon',
    'cart.coupon.ph': 'Enter coupon code',
    'cart.coupon.apply': 'Apply',
    'cart.coupon.applied': '✓ Discount applied',
    'cart.coupon.invalid': 'Invalid coupon code',
    'cart.coupon.discount': 'Discount',

    // Categories
    'cat.all': 'All',
    'cat.الأدوات والمستلزمات الدراسية': 'Study Tools & Supplies',
    'cat.القصص والكتب والروايات': 'Stories, Books & Novels',
    'cat.الألعاب الورقية وتنمية المهارات': 'Board Games & Skill Building',
    'cat.الهدايا والمقتنيات': 'Gifts & Collectibles',
    'cat.أدوات تعليم القرآن': 'Quran Learning Tools',
    'cat.قسم الملابس': 'Clothing',

    // Tags
    'tag.أسرة': 'Family',
    'tag.أطفال': 'Children',
    'tag.ألواح': 'Boards',
    'tag.أولاد': 'Boys',
    'tag.إسلامي': 'Islamic',
    'tag.إكسسوار': 'Accessories',
    'tag.إنفوجرافيك': 'Infographic',
    'tag.إيمان': 'Faith',
    'tag.بنات': 'Girls',
    'tag.تاريخ': 'History',
    'tag.تربوية': 'Educational',
    'tag.تربية': 'Upbringing',
    'tag.تساؤلات': 'Questions',
    'tag.تعليم': 'Learning',
    'tag.تنظيم': 'Organization',
    'tag.حامل': 'Holder',
    'tag.حج': 'Hajj',
    'tag.حضانة': 'Kindergarten',
    'tag.رمضان': 'Ramadan',
    'tag.شبهات': 'Misconceptions',
    'tag.شخصية': 'Character',
    'tag.صيام': 'Fasting',
    'tag.طهارة': 'Purity',
    'tag.عبادات': 'Worship',
    'tag.فكر': 'Thought',
    'tag.قصص': 'Stories',
    'tag.كبار': 'Adults',
    'tag.كتب': 'Books',
    'tag.مدرسة': 'School',
    'tag.مصحف': 'Quran',
    'tag.نساء': 'Women',
    'tag.هدية': 'Gift',
    'tag.والدين': 'Parents',
    'tag.أمهات': 'Mothers',
    'tag.بازل': 'Puzzle',
    'tag.بر': 'Righteousness',
    'tag.حديث': 'Hadith',
    'tag.دبوس': 'Pin',
    'tag.شباب': 'Youth',
    'tag.شنطة': 'Bag',
    'tag.صلاة': 'Prayer',
    'tag.فقه': 'Jurisprudence',
    'tag.فلسطين': 'Palestine',
    'tag.قرآن': 'Quran',
    'tag.قيادة': 'Leadership',
    'tag.لعبة': 'Game',
    'tag.مج': 'Mug',
    'tag.مفكرة': 'Notebook',

    // Library
    'library.title': 'Digital Library',
    'library.subtitle': 'Read, Learn, Grow',
    'library.desc': 'Educational & cultural content to build tomorrow\'s leaders',
    'library.search.ph': 'Search for a book or author...',
    'library.all': 'All',
    'library.sort.newest': 'Newest',
    'library.sort.popular': 'Most Read',
    'library.sort.priceLow': 'Price: Low to High',
    'library.sort.priceHigh': 'Price: High to Low',
    'library.empty': 'No books yet',
    'library.noResults': 'No results for',
    'library.clearFilters': 'Clear filters',
    'library.results': 'result',
    'library.freePages': 'free pages',
    'library.free': 'Free',
    'library.notFound': 'Book not found',
    'library.backTo': '← Back to Library',
    'library.fullAccess': '✓ Full Access',
    'library.pages': 'pages',
    'library.freePagesLabel': 'free',
    'library.readers': 'readers',
    'library.fullPrice': 'Digital Edition Price',
    'library.buyNow': 'Buy Digital Edition',
    'library.signIn': 'Sign in to Purchase',
    'library.securePay': '✓ Secure Payment',
    'library.instantAccess': '✓ Instant Access',
    'library.haveAccess': 'You have full access to this book',
    'library.share': 'Share with a friend',
    'library.backToLib': 'Library',
    'library.readerTab': '📖 Reader',
    'library.infoTab': 'ℹ️ Info',
    'library.uploading': 'Book file is being uploaded',
    'freeMedia.tab': '⬇️ Free Media',
    'freeMedia.title': 'Muslim Leader Free Media',
    'freeMedia.desc': 'Free audio files, coloring pages, and PDFs for you and your children',
    'freeMedia.download': 'Download',
    'freeMedia.empty': 'No media available yet',
    'freeMedia.mp3': 'Audio File',
    'freeMedia.image': 'Coloring Page',
    'freeMedia.pdf': 'PDF File',

    // Support system
    'support.requestBtn': 'Request Price Support',
    'support.requestTitle': 'Request Price Support',
    'support.requestSent': 'Your request has been sent — we will review it soon',
    'support.activeRequest': 'You have an active support request for this product',
    'support.myRequests': 'My Support Requests',
    'support.sponsorTitle': 'Sponsor a copy for someone in need',
    'support.sponsorDesc': 'Purchase a copy of this product and we will deliver it to someone who requested support',
    'support.sponsorImpact': 'My Sponsorship Impact',
  },
} as const;

type TranslationKey = keyof typeof translations.ar;

interface LangContextType {
  lang: Lang;
  /** `refresh: false` keeps the page as it is (a client-only app such as زئير must not be
   *  re-rendered from the server mid-playback). */
  toggleLang: (opts?: { refresh?: boolean } | React.SyntheticEvent) => void;
  t: (key: TranslationKey) => string;
  isRtl: boolean;
}

const LangContext = createContext<LangContextType>({
  lang: 'ar',
  toggleLang: () => {},
  t: (key) => key,
  isRtl: true,
});

/** Countries where the site opens in Arabic for a first-time visitor (Arab League members). */
const ARABIC_COUNTRIES = new Set([
  'EG', 'SA', 'AE', 'KW', 'QA', 'BH', 'OM', 'YE', 'JO', 'LB', 'SY', 'IQ', 'PS',
  'LY', 'TN', 'DZ', 'MA', 'SD', 'MR', 'SO', 'DJ', 'KM',
]);
const LANG_COOKIE = 'ml_lang';

/** Write the choice where both the browser (localStorage) and the server (cookie) read it. */
function rememberLang(l: Lang) {
  try { localStorage.setItem('lang', l); } catch { /* private mode */ }
  document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}
function applyToDocument(l: Lang) {
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}

/**
 * Which language the site speaks. In order:
 *   1. the visitor's own choice (the EN/ع toggle, stored);
 *   2. an /en address (the server already rendered it in English — `initialLang`);
 *   3. a first visit: a browser set to Arabic, or a visitor in an Arab country → Arabic;
 *      anyone else → English. Before this, the site opened in Arabic for the whole world,
 *      and a visitor from Turkey or the US had to find a small "EN" button to read it.
 * An automatic pick is remembered as if chosen, so the server renders that language on
 * the next page (no flash of Arabic) — and the toggle always overrides it.
 */
export function LanguageProvider({ children, initialLang = 'ar' }: { children: ReactNode; initialLang?: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const router = useRouter();

  useEffect(() => {
    const onEnUrl = window.location.pathname === '/en' || window.location.pathname.startsWith('/en/');
    let saved: string | null = null;
    try { saved = localStorage.getItem('lang'); } catch { /* ignore */ }
    const set = (l: Lang, remember: boolean) => {
      setLang(l); applyToDocument(l);
      if (remember) rememberLang(l);
    };
    if (onEnUrl) { set('en', !saved); return; }
    if (saved === 'en' || saved === 'ar') { set(saved, true); return; }

    // First visit: decide.
    const browserArabic = (navigator.languages || [navigator.language]).some(x => /^ar\b/i.test(x || ''));
    if (browserArabic) { set('ar', true); return; }
    let known: string | null = null;
    try { known = localStorage.getItem('ml-pricing-origin') || localStorage.getItem('ml-pricing-country'); } catch { /* ignore */ }
    if (known) { set(ARABIC_COUNTRIES.has(known.toUpperCase()) ? 'ar' : 'en', true); return; }
    fetch('/api/geo', { signal: AbortSignal.timeout(3000) })
      .then(r => r.json())
      .then(d => {
        const cc = typeof d?.country === 'string' ? d.country.toUpperCase() : null;
        // Unknown country: Arabic stays (the site's home audience); English otherwise.
        set(cc && !ARABIC_COUNTRIES.has(cc) ? 'en' : 'ar', !!cc);
      })
      .catch(() => { /* stay as rendered */ });
  }, []);

  const toggleLang = (opts?: { refresh?: boolean } | React.SyntheticEvent) => {
    const next: Lang = lang === 'ar' ? 'en' : 'ar';
    rememberLang(next);
    // Leaving the English address for Arabic: go to the Arabic URL, or the /en path would
    // keep forcing English on the next load.
    const p = window.location.pathname;
    if (next === 'ar' && (p === '/en' || p.startsWith('/en/'))) {
      window.location.assign((p.slice(3) || '/') + window.location.search + window.location.hash);
      return;
    }
    setLang(next);
    applyToDocument(next);
    // Pages rendered on the server (the privacy policy, metadata) read the cookie: ask for
    // them again in the new language.
    // (Used as an onClick, `opts` is the click event — only an explicit `false` skips it.)
    if (!(opts && 'refresh' in opts && opts.refresh === false)) router.refresh();
  };
  const t = (key: TranslationKey): string => translations[lang][key] ?? key;
  const isRtl = lang === 'ar';

  return (
    <LangContext.Provider value={{ lang, toggleLang, t, isRtl }}>
      {children}
    </LangContext.Provider>
  );
}

export const useLang = () => useContext(LangContext);
