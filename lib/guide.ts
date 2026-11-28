import type { Locale } from "@/lib/i18n/config";

/**
 * The ReplyBooker user guide (/guide): step-by-step training for owners.
 * Written in Somali, English and Luganda; other languages show English.
 */
export type GuideSection = {
  id: string;
  icon: "start" | "bot" | "calendar" | "orders" | "cashier" | "stock" | "debts" | "shop" | "plans";
  title: string;
  intro: string;
  steps: string[];
  tip?: string;
  /** Dashboard page this section is about. */
  href?: string;
};
export type Guide = {
  title: string;
  description: string;
  kicker: string;
  intro: string;
  contents: string;
  open: string;
  tipLabel: string;
  faqTitle: string;
  faq: { q: string; a: string }[];
  ctaTitle: string;
  ctaBody: string;
  ctaWhatsapp: string;
  ctaStart: string;
  waText: string;
  sections: GuideSection[];
};

const so: Guide = {
  title: "Hagaha ReplyBooker: sida loo isticmaalo",
  description:
    "Tababar tallaabo-tallaabo ah oo af-Soomaali ah: bot-ka WhatsApp, ballamaha, dalabyada, cashirka, stock-ga iyo buugga deynta ee ReplyBooker.",
  kicker: "Tababar · Bilaash",
  intro: "Ku baro ReplyBooker 10 daqiiqo gudahood. Qayb kasta waxay leedahay tallaabooyin fudud oo aad isla markiiba ku dhaqmi karto.",
  contents: "Waxa ku jira",
  open: "Fur bogga",
  tipLabel: "Talo",
  faqTitle: "Su'aalaha badanaa la is weydiiyo",
  faq: [
    { q: "Ma u baahanahay computer?", a: "Maya. ReplyBooker wuxuu ku shaqeeyaa taleefan kasta oo browser leh (Chrome, Safari). Computer wuu fududeeyaa, laakiin looma baahna." },
    { q: "Bot-ku ma ku hadlaa af-Soomaali iyo Luganda?", a: "Haa. Bot-ku wuxuu ugu jawaabaa macmiilka luqadda uu ku qoro: af-Soomaali, Luganda, Swahili, English iyo 10 luqadood." },
    { q: "Cashirku ma shaqeeyaa internet la'aan?", a: "Haa, qorshaha Starter iyo Pro. Iibka waa la kaydiyaa, marka internet-ku soo noqdona si toos ah ayaa loo diraa." },
    { q: "Sidee lacag u bixiyaa?", a: "MTN MoMo, Airtel Money, EVC Plus, Salaam Bank, Premier Bank ama Dahabshiil. Habaynta → Qorshaha ayaa ku jira lambarada." },
    { q: "Haddii aan dhib la kulmo, yaa i caawinaya?", a: "Nagala soo xiriir WhatsApp, waan kuu dejinaynaa bilaash." },
  ],
  ctaTitle: "Ma u baahan tahay caawimaad?",
  ctaBody: "WhatsApp nagu soo qor: bilaash ayaan kuu dejinaynaa oo aan ku tusaynaa.",
  ctaWhatsapp: "WhatsApp-ka nagala soo xiriir",
  ctaStart: "Bilow bilaash",
  waText: "Asc, waxaan rabaa caawimaad ReplyBooker 👋 (hagaha)",
  sections: [
    {
      id: "bilow",
      icon: "start",
      title: "1. Bilow: samee akoon oo geli xogta ganacsiga",
      intro: "Bot-ka iyo cashirku waxay wax walba ka akhriyaan xogta ganacsigaaga. Marka hore buuxi.",
      steps: [
        "Gal replybooker.com, riix \"Bilow bilaash\", kadib geli email iyo password.",
        "Dashboard → Xogta ganacsiga: geli magaca ganacsiga iyo sharaxaad gaaban.",
        "Lacagta dooro (tusaale UGX Uganda, USD Soomaaliya) iyo saacadda (time zone).",
        "Adeegyada: ku dar alaab/adeeg kasta iyo qiimihiisa (Burger · 8,000).",
        "Saacadaha shaqada iyo su'aalaha badanaa la weydiiyo (FAQ) ku dar, kadib riix Kaydi.",
      ],
      tip: "Magacyada alaabta si fudud u qor (Burger, Chips). Cashirka, stock-ga iyo bot-ka ayaa isla magacyadaas isticmaala.",
      href: "/dashboard/knowledge",
    },
    {
      id: "bot",
      icon: "bot",
      title: "2. Bot-ka WhatsApp AI",
      intro: "Bot-ku wuxuu macaamiishaada ugu jawaabaa 24/7, xitaa marka aad hurudo.",
      steps: [
        "Dashboard → Tijaabi chat-ka: u qor sidii macmiil (\"Imisa Burger?\"), kana daawo jawaabta.",
        "Haddii jawaabtu khaldan tahay, Xogta ganacsiga ka sax, ka dibna mar kale tijaabi.",
        "Habaynta → WhatsApp: ku xir lambarkaaga WhatsApp (qorshaha Starter/Pro). Waan kugu caawinaynaa.",
        "Wada-hadallada oo dhan waxaad ka arkaysaa Guud ahaan → wada-hadallada dhowaan.",
      ],
      tip: "Bot-ku waligiis qiimo ma sameeyo. Wuxuu isticmaalaa oo kaliya qiimaha aad gelisay.",
      href: "/dashboard/chat-test",
    },
    {
      id: "ballamo",
      icon: "calendar",
      title: "3. Ballamaha iyo xusuusinta",
      intro: "Salon, clinic ama adeeg kasta oo ballan leh: bot-ku ballanta wuu qoraa, macmiilkana wuu xusuusiyaa.",
      steps: [
        "Macmiilku WhatsApp ayuu ku codsadaa ballan. Bot-ku wuxuu weydiinayaa adeegga, maalinta, saacadda iyo magaca.",
        "Bot-ku faahfaahinta ayuu ku celinayaa, kadibna marka macmiilku yiraahdo \"haa\", ballanta ayaa la diiwaangelinayaa.",
        "Dashboard → Ballamaha: xaqiiji ama baaji ballan kasta.",
        "Xusuusin ayaa macmiilka loo dirayaa maalin ka hor ballanta, si uusan u illoobin.",
      ],
      tip: "Ballan kasta oo cusub WhatsApp ayaa laguugu soo sheegayaa.",
      href: "/dashboard/bookings",
    },
    {
      id: "dalabyo",
      icon: "orders",
      title: "4. Dalabyada WhatsApp",
      intro: "Makhaayad ama dukaan: bot-ku dalabka wuu qaataa, qiimahana wuu xisaabiyaa.",
      steps: [
        "Macmiilku wuxuu qoraa waxa uu rabo (\"2 Burger iyo Chips\").",
        "Bot-ku wuxuu ku celinayaa dalabka iyo wadarta, kadibna wuxuu sugayaa \"haa\".",
        "Dashboard → Dalabada: dalab kasta, ka dibna u beddel \"La diyaariyay\" ama \"La keenay\".",
      ],
      href: "/dashboard/orders",
    },
    {
      id: "cashir",
      icon: "cashier",
      title: "5. Cashirka iyo rasiidka",
      intro: "Iibka dukaanka gudihiisa ku diiwaangeli taleefanka, una dir macmiilka rasiid.",
      steps: [
        "Dashboard → Cashir: taabo alaabta (hal taabasho = 1). + iyo − ayaa tirada beddela.",
        "Alaab aan liiska ku jirin? Isticmaal \"Shay kale\": magac + qiimo.",
        "Haddii aad rabto, geli magaca iyo WhatsApp-ka macmiilka.",
        "Riix \"Diiwaangeli iibka\": rasiid lambar leh ayaa soo baxaya, kana dooro Daabac ama U dir WhatsApp.",
        "Kor waxaa ka muuqda iibka maanta iyo tirada iibka.",
      ],
      tip: "Starter/Pro: internet-ku haddii uu go'o, sii iibi. Marka uu soo noqdo, iibka ayaa si toos ah loo diraa.",
      href: "/dashboard/cashier",
    },
    {
      id: "stock",
      icon: "stock",
      title: "6. Stock (Kayd)",
      intro: "Ogow inta alaab kasta ka hartay. Iib kasta si toos ah ayuu uga jarayaa.",
      steps: [
        "Dashboard → Stock: qaybta \"Weli lama raacin\", ku qor tirada alaab kasta agteeda.",
        "Hal mar riix \"Kaydi dhammaan\". Adeegyada (sida timo-jar) madhan ka tag.",
        "Alaab cusub ayaa timid? Geli tirada, kadibna riix \"+ Ku dar\". Tirin gacan ah kadib, riix \"Dhig\".",
        "Calaamad jaalle ah = wuu yaraaday. Calaamad cas = wuu dhammaaday, bot-kuna ma iibinayo.",
      ],
      tip: "\"Digniin marka\" waa tirada marka calaamadda jaallaha ahi soo baxayso (default 5).",
      href: "/dashboard/stock",
    },
    {
      id: "deyn",
      icon: "debts",
      title: "7. Buugga deynta",
      intro: "Deynta macaamiisha ku qor, xusuusinna WhatsApp ugu dir.",
      steps: [
        "Dashboard → Buugga Deynta: ku dar magaca, lambarka iyo lacagta.",
        "Marka uu wax bixiyo, geli lacagta la bixiyay: inta hartay ayaa si toos ah loo xisaabiyaa.",
        "Riix xusuusinta WhatsApp: farriin diyaar ah oo lambarka lacag-bixintaada wadata ayaa furmaysa.",
      ],
      href: "/dashboard/debts",
    },
    {
      id: "dukaan",
      icon: "shop",
      title: "8. Bogga dukaanka iyo QR",
      intro: "Bog online ah oo liiska alaabtaada iyo badhanka WhatsApp leh.",
      steps: [
        "Dashboard → Bogga dukaanka: dooro magac (link) iyo lambarka WhatsApp.",
        "Daabac QR code-ka, kuna dheji miiska ama derbiga.",
        "Macmiilku QR-ka ayuu sawirayaa, wuxuu arkayaa liiska, kadibna WhatsApp ayuu kuugu soo qorayaa.",
      ],
      href: "/dashboard/shop",
    },
    {
      id: "qorshe",
      icon: "plans",
      title: "9. Qorshayaasha iyo lacag bixinta",
      intro: "Dooro qorshaha ku habboon ganacsigaaga.",
      steps: [
        "Cashier $5/bishii: cashir online + rasiid.",
        "Starter $20/bishii: bot WhatsApp + cashir online iyo offline + stock + wax walba.",
        "Pro $49/bishii: ganacsiyo waaweyn, jawaabo badan.",
        "Habaynta → Qorshaha: dir lacagta (MTN, Airtel, EVC, bangi), kadibna noo soo dir rasiidka WhatsApp.",
      ],
      tip: "Bil kasta, sannadkii waxaad helaysaa 2 bilood oo bilaash ah.",
      href: "/dashboard/settings#plan",
    },
  ],
};

const en: Guide = {
  title: "ReplyBooker guide: how to use it",
  description:
    "Step-by-step training: the WhatsApp AI bot, bookings, orders, cashier, stock and debt book in ReplyBooker.",
  kicker: "Training · Free",
  intro: "Learn ReplyBooker in 10 minutes. Each section has short steps you can follow right away.",
  contents: "Contents",
  open: "Open page",
  tipLabel: "Tip",
  faqTitle: "Frequently asked questions",
  faq: [
    { q: "Do I need a computer?", a: "No. ReplyBooker works on any phone with a browser (Chrome, Safari). A computer is handy but not required." },
    { q: "Does the bot speak Somali and Luganda?", a: "Yes. The bot replies in the customer's language: Somali, Luganda, Swahili, English and more — 10 languages." },
    { q: "Does the cashier work without internet?", a: "Yes, on Starter and Pro. Sales are saved on the device and sent automatically when the internet is back." },
    { q: "How do I pay?", a: "MTN MoMo, Airtel Money, EVC Plus, Salaam Bank, Premier Bank or Dahabshiil. The numbers are in Settings → Plan." },
    { q: "Who helps me if I get stuck?", a: "Message us on WhatsApp — we'll set it up with you for free." },
  ],
  ctaTitle: "Need help?",
  ctaBody: "Message us on WhatsApp: we'll set it up with you and show you around, free.",
  ctaWhatsapp: "Message us on WhatsApp",
  ctaStart: "Start free",
  waText: "Hi, I need help with ReplyBooker 👋 (guide)",
  sections: [
    {
      id: "bilow",
      icon: "start",
      title: "1. Get started: create an account and add your business info",
      intro: "The bot and the cashier read everything from your business info. Fill it in first.",
      steps: [
        "Go to replybooker.com, tap \"Start free\" and enter an email and password.",
        "Dashboard → Knowledge base: add your business name and a short description.",
        "Choose your currency (e.g. UGX in Uganda) and time zone.",
        "Services: add each item or service with its price (Burger · 8,000).",
        "Add opening hours and FAQs, then tap Save.",
      ],
      tip: "Keep item names simple (Burger, Chips). The cashier, stock and bot all use the same names.",
      href: "/dashboard/knowledge",
    },
    {
      id: "bot",
      icon: "bot",
      title: "2. The WhatsApp AI bot",
      intro: "The bot answers your customers 24/7, even while you sleep.",
      steps: [
        "Dashboard → Chat tester: write like a customer (\"How much is a burger?\") and see the reply.",
        "If a reply is wrong, fix it in the Knowledge base and test again.",
        "Settings → WhatsApp: connect your WhatsApp number (Starter/Pro). We'll help you.",
        "See every conversation on the Overview page.",
      ],
      tip: "The bot never invents prices. It only uses the prices you entered.",
      href: "/dashboard/chat-test",
    },
    {
      id: "ballamo",
      icon: "calendar",
      title: "3. Bookings and reminders",
      intro: "Salons, clinics and any appointment business: the bot books and reminds customers.",
      steps: [
        "The customer asks for a booking on WhatsApp. The bot asks for the service, day, time and name.",
        "The bot repeats the details and books once the customer says \"yes\".",
        "Dashboard → Bookings: confirm or cancel each booking.",
        "A reminder is sent to the customer the day before, so they don't forget.",
      ],
      tip: "You get a WhatsApp message for every new booking.",
      href: "/dashboard/bookings",
    },
    {
      id: "dalabyo",
      icon: "orders",
      title: "4. WhatsApp orders",
      intro: "Restaurants and shops: the bot takes the order and works out the total.",
      steps: [
        "The customer writes what they want (\"2 burgers and chips\").",
        "The bot repeats the order and total, and waits for \"yes\".",
        "Dashboard → Orders: see each order and mark it prepared or delivered.",
      ],
      href: "/dashboard/orders",
    },
    {
      id: "cashir",
      icon: "cashier",
      title: "5. Cashier and receipts",
      intro: "Ring up in-shop sales on your phone and send the customer a receipt.",
      steps: [
        "Dashboard → Cashier: tap items (one tap = 1). + and − change the quantity.",
        "Item not on the list? Use \"Custom item\": name + price.",
        "Optionally add the customer's name and WhatsApp number.",
        "Tap \"Record sale\": a numbered receipt appears — Print it or Send on WhatsApp.",
        "Today's total and number of sales are shown at the top.",
      ],
      tip: "Starter/Pro: keep selling when the internet drops. Sales sync automatically when it's back.",
      href: "/dashboard/cashier",
    },
    {
      id: "stock",
      icon: "stock",
      title: "6. Stock",
      intro: "Know how many of each item you have left. Every sale deducts it automatically.",
      steps: [
        "Dashboard → Stock: under \"Not tracked yet\", type the count next to each item.",
        "Tap \"Save all\" once. Leave services (like haircuts) empty.",
        "New delivery? Type the amount and tap \"+ Add\". After a manual count, tap \"Set\".",
        "Yellow = running low. Red = finished, and the bot stops selling it.",
      ],
      tip: "\"Alert at\" is the count where the yellow warning appears (default 5).",
      href: "/dashboard/stock",
    },
    {
      id: "deyn",
      icon: "debts",
      title: "7. Debt book",
      intro: "Record what customers owe and send WhatsApp reminders.",
      steps: [
        "Dashboard → Debt book: add the name, number and amount.",
        "When they pay part, enter the payment: the balance updates automatically.",
        "Tap the WhatsApp reminder: a ready message with your payment number opens.",
      ],
      href: "/dashboard/debts",
    },
    {
      id: "dukaan",
      icon: "shop",
      title: "8. Shop page and QR code",
      intro: "An online page with your menu and a WhatsApp button.",
      steps: [
        "Dashboard → Shop page: choose a link name and your WhatsApp number.",
        "Print the QR code and put it on the counter or wall.",
        "Customers scan it, see your menu and message you on WhatsApp.",
      ],
      href: "/dashboard/shop",
    },
    {
      id: "qorshe",
      icon: "plans",
      title: "9. Plans and payment",
      intro: "Choose the plan that fits your business.",
      steps: [
        "Cashier $5/month: online cashier + receipts.",
        "Starter $20/month: WhatsApp bot + online and offline cashier + stock + everything.",
        "Pro $49/month: bigger businesses, more replies.",
        "Settings → Plan: send the payment (MTN, Airtel, EVC, bank) and send us the receipt on WhatsApp.",
      ],
      tip: "Pay yearly and get 2 months free.",
      href: "/dashboard/settings#plan",
    },
  ],
};

const lg: Guide = {
  title: "Ekitabo kya ReplyBooker: engeri y'okukikozesaamu",
  description:
    "Okuyiga mutendera ku mutendera: bot ya WhatsApp, okulagaana, okulagira, cashier, sitooka n'ekitabo ky'amabanja mu ReplyBooker.",
  kicker: "Okuyiga · Bwereere",
  intro: "Yiga ReplyBooker mu ddakiika 10. Buli kitundu kirina emitendera emimpi gy'osobola okugoberera amangu ddala.",
  contents: "Ebirimu",
  open: "Ggulawo",
  tipLabel: "Amagezi",
  faqTitle: "Ebibuuzo ebibuuzibwa ennyo",
  faq: [
    { q: "Nneetaaga kompyuta?", a: "Nedda. ReplyBooker ekola ku ssimu yonna erimu browser (Chrome, Safari). Kompyuta eyamba naye tekyetaagisa." },
    { q: "Bot eyogera Oluganda?", a: "Yee. Bot eddamu mu lulimi bakasitoma lwe bawandiise: Oluganda, Oluswayiri, Olungereza, Olusomali n'endala, ennimi 10." },
    { q: "Cashier ekola nga tewali yintaneti?", a: "Yee, ku Starter ne Pro. Okutunda kuterekebwa ku ssimu, ne kusindikibwa yintaneti bw'edda." },
    { q: "Nsasula ntya?", a: "MTN MoMo, Airtel Money, EVC Plus oba bbanka. Ennamba ziri mu Settings → Plan." },
    { q: "Ani anaanyamba bwe nzibuwalirwa?", a: "Tuwandiikire ku WhatsApp, tujja kukuteekerawo bwereere." },
  ],
  ctaTitle: "Weetaaga obuyambi?",
  ctaBody: "Tuwandiikire ku WhatsApp: tujja kukuteekerawo era tukulage, bwereere.",
  ctaWhatsapp: "Tuwandiikire ku WhatsApp",
  ctaStart: "Tandika bwereere",
  waText: "Ki kati, njagala obuyambi ku ReplyBooker 👋 (ekitabo)",
  sections: [
    {
      id: "bilow",
      icon: "start",
      title: "1. Tandika: kola akawunti era oteekemu ebikwata ku bizinensi",
      intro: "Bot ne cashier bisoma byonna okuva mu bikwata ku bizinensi yo. Bijjuze okusooka.",
      steps: [
        "Genda ku replybooker.com, nyiga \"Tandika bwereere\", oteekemu email ne password.",
        "Dashboard → Knowledge base: teekamu erinnya lya bizinensi n'ennyinnyonnyola ennyimpi.",
        "Londa ssente (UGX mu Uganda) n'essaawa (time zone).",
        "Services: gattako buli kintu n'omuwendo gwakyo (Burger · 8,000).",
        "Gattako essaawa z'okukola n'ebibuuzo (FAQ), olwo nyiga Save.",
      ],
      tip: "Amannya g'ebintu gakuume nga mangu (Burger, Chips). Cashier, sitooka ne bot bikozesa amannya ago gemu.",
      href: "/dashboard/knowledge",
    },
    {
      id: "bot",
      icon: "bot",
      title: "2. Bot ya WhatsApp AI",
      intro: "Bot eddamu bakasitoma bo essaawa 24/7, ne bw'oba weebase.",
      steps: [
        "Dashboard → Chat tester: wandiika nga kasitoma (\"Burger meka?\") olabe eky'okuddamu.",
        "Bwe kiba kikyamu, kitereeze mu Knowledge base, olwo gezaako nate.",
        "Settings → WhatsApp: yunga ennamba yo eya WhatsApp (Starter/Pro). Tujja kukuyamba.",
        "Laba emboozi zonna ku lupapula Overview.",
      ],
      tip: "Bot tekola miwendo gyayo. Ekozesa emiwendo gy'otaddeyo gyokka.",
      href: "/dashboard/chat-test",
    },
    {
      id: "ballamo",
      icon: "calendar",
      title: "3. Okulagaana n'okujjukiza",
      intro: "Salon, clinic n'emirimu gyonna egy'okulagaana: bot ekola okulagaana era ejjukiza bakasitoma.",
      steps: [
        "Kasitoma asaba okulagaana ku WhatsApp. Bot ebuuza obuweereza, olunaku, essaawa n'erinnya.",
        "Bot eddamu ebikwata ku nsonga, n'ekakasa kasitoma bw'agamba \"yee\".",
        "Dashboard → Bookings: kakasa oba sazaamu buli kulagaana.",
        "Kasitoma ajjukizibwa olunaku olumu nga tannatuuka, aleme kwerabira.",
      ],
      href: "/dashboard/bookings",
    },
    {
      id: "dalabyo",
      icon: "orders",
      title: "4. Okulagira ku WhatsApp",
      intro: "Restaurant n'amaduuka: bot etwala okulagira n'ebala omuwendo gwonna.",
      steps: [
        "Kasitoma awandiika ky'ayagala (\"Burger 2 ne chips\").",
        "Bot eddamu okulagira n'omuwendo gwonna, n'erinda \"yee\".",
        "Dashboard → Orders: laba buli kulagira.",
      ],
      href: "/dashboard/orders",
    },
    {
      id: "cashir",
      icon: "cashier",
      title: "5. Cashier ne lisiiti",
      intro: "Wandiika okutunda mu dduuka ku ssimu yo, era osindikire kasitoma lisiiti.",
      steps: [
        "Dashboard → Cashier: nyiga ebintu (okunyiga omulundi gumu = 1). + ne − bikyusa omuwendo.",
        "Ekintu tekiri ku lukalala? Kozesa \"Custom item\": erinnya + omuwendo.",
        "Bw'oba oyagala, teekamu erinnya ne WhatsApp ya kasitoma.",
        "Nyiga \"Record sale\": lisiiti erina ennamba evaayo — Print oba sindika ku WhatsApp.",
      ],
      tip: "Starter/Pro: weeyongere okutunda yintaneti bw'evaawo. Okutunda kusindikibwa yo bw'edda.",
      href: "/dashboard/cashier",
    },
    {
      id: "stock",
      icon: "stock",
      title: "6. Sitooka",
      intro: "Manya bimeka ebisigaddewo ku buli kintu. Buli kutunda kukyendeeza.",
      steps: [
        "Dashboard → Sitooka: wansi wa \"Tebinnagobererwa\", wandiika omuwendo okumpi ne buli kintu.",
        "Nyiga \"Tereka byonna\" omulundi gumu. Obuweereza (nga okusala enviiri) bulekeemu kikalu.",
        "Ebintu ebipya bituuse? Wandiika omuwendo onyige \"+ Gattako\".",
        "Kya kyenvu = kiggwaawo. Kimyufu = kiweddewo, era bot telikitunda.",
      ],
      href: "/dashboard/stock",
    },
    {
      id: "deyn",
      icon: "debts",
      title: "7. Ekitabo ky'amabanja",
      intro: "Wandiika bakasitoma bye bakubanja era obajjukize ku WhatsApp.",
      steps: [
        "Dashboard → Debt book: gattako erinnya, ennamba n'omuwendo.",
        "Bwe basasulako, wandiika ssente ezisasuddwa: ebisigadde bibalibwa.",
        "Nyiga okujjukiza ku WhatsApp: obubaka obwetegefu bugguka.",
      ],
      href: "/dashboard/debts",
    },
    {
      id: "dukaan",
      icon: "shop",
      title: "8. Olupapula lw'edduuka ne QR",
      intro: "Olupapula ku yintaneti olulimu ebintu byo n'eppeesa lya WhatsApp.",
      steps: [
        "Dashboard → Shop page: londa erinnya lya link n'ennamba ya WhatsApp.",
        "Kuba QR code ogiteeke ku mmeeza oba ku kisenge.",
        "Bakasitoma bagisika, balaba ebintu, ne bakuwandiikira ku WhatsApp.",
      ],
      href: "/dashboard/shop",
    },
    {
      id: "qorshe",
      icon: "plans",
      title: "9. Enteekateeka n'okusasula",
      intro: "Londa enteekateeka egwanira bizinensi yo.",
      steps: [
        "Cashier $5/omwezi: cashier ku yintaneti + lisiiti.",
        "Starter $20/omwezi: bot ya WhatsApp + cashier ku yintaneti ne awatali + sitooka + byonna.",
        "Pro $49/omwezi: bizinensi ennene.",
        "Settings → Plan: sasula (MTN, Airtel), otuweereze lisiiti ku WhatsApp.",
      ],
      href: "/dashboard/settings#plan",
    },
  ],
};

const GUIDES: Partial<Record<Locale, Guide>> = { so, en, lg };

export function getGuide(locale: Locale): Guide {
  return GUIDES[locale] ?? en;
}

export const GUIDE_LOCALES = Object.keys(GUIDES) as Locale[];
