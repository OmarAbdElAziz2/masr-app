/* قائمة المصادر التي لا تعطي RSS صالحاً — كل مصدر وطرقه بالترتيب.
   route html  : صفحة القائمة على الموقع نفسه (الأفضل: صور + تواريخ من الصفحة)
   route bing  : Bing News مقيد بالنطاق، يرجع رابط الناشر المباشر بعد فك رابط التحويل
   route gnews : Google News مقيد بالنطاق (آخر حل: الرابط يمر بجوجل نيوز)

   لإضافة موقع: أضف كائناً هنا فقط. لا حاجة لتعديل أي ملف آخر. */

export const SOURCES = [
  /* ---- المصادر التي كانت تظهر «غير متاح» في الموقع ---- */
  {
    id: 'ahram', name: 'الأهرام', cls: 'semi', tag: 'شبه رسمية', stream: 'eg', site: 'https://www.ahram.org.eg',
    routes: [
      { type: 'html', url: 'https://gate.ahram.org.eg/', max: 14 },
      { type: 'html', url: 'https://www.ahram.org.eg/', max: 14 },
      { type: 'bing', domain: 'ahram.org.eg' },
      { type: 'gnews', domain: 'ahram.org.eg' }
    ]
  },
  {
    id: 'ahramen', name: 'Ahram Online', cls: 'semi', tag: 'شبه رسمية', stream: 'eg', site: 'https://english.ahram.org.eg',
    routes: [
      { type: 'html', url: 'https://english.ahram.org.eg/', max: 12 },
      { type: 'bing', domain: 'english.ahram.org.eg' },
      { type: 'gnews', domain: 'english.ahram.org.eg' }
    ]
  },
  {
    id: 'sis', name: 'هيئة الاستعلامات', cls: 'state', tag: 'حكومية', stream: 'eg', site: 'https://www.sis.gov.eg',
    routes: [
      { type: 'html', url: 'https://www.sis.gov.eg/', max: 12 },
      { type: 'bing', domain: 'sis.gov.eg' },
      { type: 'gnews', domain: 'sis.gov.eg' }
    ]
  },
  {
    id: 'mfa', name: 'وزارة الخارجية', cls: 'state', tag: 'حكومية', stream: 'eg', site: 'https://www.mfa.gov.eg',
    routes: [
      { type: 'html', url: 'https://www.mfa.gov.eg/', max: 12 },
      { type: 'bing', domain: 'mfa.gov.eg' },
      { type: 'gnews', domain: 'mfa.gov.eg' }
    ]
  },
  {
    id: 'las', name: 'جامعة الدول العربية', cls: 'official', tag: 'إقليمي', stream: 'world', site: 'https://www.lasportal.org',
    routes: [
      { type: 'html', url: 'http://www.lasportal.org/', max: 12 },
      { type: 'bing', domain: 'lasportal.org' },
      { type: 'gnews', domain: 'lasportal.org' }
    ]
  },

  /* ---- صحف مصرية خاصة بلا RSS في التطبيق ---- */
  {
    id: 'shorouk', name: 'الشروق', cls: 'indep', tag: 'مصرية مستقلة', stream: 'eg', site: 'https://www.shorouknews.com',
    routes: [
      { type: 'html', url: 'https://www.shorouknews.com/', article: /\/news\/view\.aspx/, max: 14 },
      { type: 'bing', domain: 'shorouknews.com' }
    ]
  },
  {
    id: 'masrawy', name: 'مصراوي', cls: 'indep', tag: 'مصرية خاصة', stream: 'eg', site: 'https://www.masrawy.com',
    routes: [
      { type: 'html', url: 'https://www.masrawy.com/', article: /\/news\/news_[a-z]+\/details\/\d{4}\/\d{2}\/\d{2}\/\d+/, max: 16 },
      { type: 'bing', domain: 'masrawy.com' }
    ]
  },
  {
    id: 'dostor', name: 'الدستور', cls: 'indep', tag: 'مصرية مستقلة', stream: 'eg', site: 'https://www.dostor.org',
    routes: [
      { type: 'html', url: 'https://www.dostor.org/', max: 14 },
      { type: 'bing', domain: 'dostor.org' },
      { type: 'gnews', domain: 'dostor.org' }
    ]
  },
  {
    id: 'watan', name: 'الوطن', cls: 'indep', tag: 'مصرية خاصة', stream: 'eg', site: 'https://www.elwatannews.com',
    routes: [
      { type: 'html', url: 'https://www.elwatannews.com/', max: 14 },
      { type: 'bing', domain: 'elwatannews.com' },
      { type: 'gnews', domain: 'elwatannews.com' }
    ]
  },
  {
    id: 'akhbarelyom', name: 'أخبار اليوم', cls: 'semi', tag: 'شبه رسمية', stream: 'eg', site: 'https://www.akhbarelyom.com',
    routes: [
      { type: 'html', url: 'https://www.akhbarelyom.com/', max: 14 },
      { type: 'bing', domain: 'akhbarelyom.com' },
      { type: 'gnews', domain: 'akhbarelyom.com' }
    ]
  },
  {
    id: 'wafd', name: 'الوفد', cls: 'indep', tag: 'مصرية خاصة', stream: 'eg', site: 'https://www.alwafd.news',
    routes: [
      { type: 'html', url: 'https://www.alwafd.news/', max: 14 },
      { type: 'bing', domain: 'alwafd.news' },
      { type: 'gnews', domain: 'alwafd.news' }
    ]
  },
  {
    id: 'bawaba', name: 'البوابة نيوز', cls: 'indep', tag: 'مصرية خاصة', stream: 'eg', site: 'https://www.albawabhnews.com',
    routes: [
      { type: 'html', url: 'https://www.albawabhnews.com/', max: 14 },
      { type: 'bing', domain: 'albawabhnews.com' },
      { type: 'gnews', domain: 'albawabhnews.com' }
    ]
  },
  {
    id: 'elfagr', name: 'الفجر', cls: 'indep', tag: 'مصرية خاصة', stream: 'eg', site: 'https://www.elfagr.org',
    routes: [
      { type: 'html', url: 'https://www.elfagr.org/', max: 14 },
      { type: 'bing', domain: 'elfagr.org' },
      { type: 'gnews', domain: 'elfagr.org' }
    ]
  },
  {
    id: 'veto', name: 'فيتو', cls: 'indep', tag: 'مصرية خاصة', stream: 'eg', site: 'https://www.vetogate.com',
    routes: [
      { type: 'html', url: 'https://www.vetogate.com/', max: 14 },
      { type: 'bing', domain: 'vetogate.com' },
      { type: 'gnews', domain: 'vetogate.com' }
    ]
  },
  {
    id: 'sada', name: 'صدى البلد', cls: 'indep', tag: 'مصرية خاصة', stream: 'eg', site: 'https://www.elbalad.news',
    routes: [
      { type: 'html', url: 'https://www.elbalad.news/', article: /^\/\d{5,}$/, max: 14 },
      { type: 'bing', domain: 'elbalad.news' },
      { type: 'gnews', domain: 'elbalad.news' }
    ]
  },
  {
    id: 'rosa', name: 'روزاليوسف', cls: 'indep', tag: 'مصرية خاصة', stream: 'eg', site: 'https://www.rosaelyoussef.com',
    routes: [
      { type: 'html', url: 'https://www.rosaelyoussef.com/', max: 14 },
      { type: 'bing', domain: 'rosaelyoussef.com' },
      { type: 'gnews', domain: 'rosaelyoussef.com' }
    ]
  }
];
