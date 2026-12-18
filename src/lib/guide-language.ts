import { formatNaira } from "@/lib/domain";
import type { Language } from "@/lib/types";

type GuideWords = {
  name: string; next: string; back: string; finish: string; close: string; guide: string;
  steps: Array<{ title: string; text: string }>;
};

export const guideWords: Record<Language, GuideWords> = {
  pcm: {
    name: "Tolu’s guide", next: "Next step", back: "Back", finish: "Finish guide", close: "Close guide", guide: "Guide",
    steps: [
      { title: "Talk to your book", text: "Tap Talk am to record a debt or payment. Check the details before saving." },
      { title: "Find a customer", text: "Open a name here to see what they owe and the entries in their book." },
      { title: "Review reminders", text: "Open Today to see who is due. Review each reminder before opening WhatsApp." },
      { title: "Switch shop books", text: "Use Shops to add or switch kiosks. Each shop keeps its own records." },
      { title: "Read an old page", text: "Use Scan book to photograph a page. Check the names and amounts before saving." },
    ],
  },
  en: {
    name: "Tolu’s guide", next: "Next step", back: "Back", finish: "Finish guide", close: "Close guide", guide: "Guide",
    steps: [
      { title: "Talk to your book", text: "Tap Talk am to record a debt or payment. Check the details before saving." },
      { title: "Find a customer", text: "Open a name here to see what they owe and their entries." },
      { title: "Review reminders", text: "Open Today to see who is due. Review each reminder before opening WhatsApp." },
      { title: "Switch shop books", text: "Use Shops to add or switch shops. Each shop keeps its own records." },
      { title: "Read an old page", text: "Use Scan book to photograph a page. Check the names and amounts before saving." },
    ],
  },
  yo: {
    name: "Ìtọ́sọ́nà Tolu", next: "Ìgbésẹ̀ tó kàn", back: "Padà", finish: "Parí", close: "Pa ìtọ́sọ́nà", guide: "Ìtọ́sọ́nà",
    steps: [
      { title: "Bá ìwé rẹ sọ̀rọ̀", text: "Tẹ Talk am láti kọ gbèsè tàbí owó tí wọ́n san. Ṣàyẹ̀wò rẹ kí o tó fi pamọ́." },
      { title: "Wá oníbàárà", text: "Tẹ orúkọ kan láti wo gbèsè àti àkọsílẹ̀ rẹ." },
      { title: "Ṣàyẹ̀wò ìránnilétí", text: "Ṣí Today láti wo àwọn tí ọjọ́ wọn tó. Ṣàyẹ̀wò ìránnilétí kí o tó ṣí WhatsApp." },
      { title: "Yí ìwé ṣọ́ọ̀bù padà", text: "Lo Shops láti fi ṣọ́ọ̀bù kún un tàbí yí padà. Ṣọ́ọ̀bù kọ̀ọ̀kan ní àkọsílẹ̀ tirẹ̀." },
      { title: "Ka ojú ìwé àtijọ́", text: "Lo Scan book láti ya fọ́tò ojú ìwé. Ṣàyẹ̀wò orúkọ àti iye owó kí o tó fi pamọ́." },
    ],
  },
  ha: {
    name: "Jagorar Tolu", next: "Mataki na gaba", back: "Koma baya", finish: "Kammala", close: "Rufe jagora", guide: "Jagora",
    steps: [
      { title: "Yi magana da littafinka", text: "Danna Talk am don rubuta bashi ko biyan kuɗi. Duba bayanan kafin ka ajiye." },
      { title: "Nemo abokin ciniki", text: "Buɗe suna don ganin bashinsa da bayanansa." },
      { title: "Duba tunatarwa", text: "Buɗe Today don ganin wanda lokacinsa ya yi. Duba saƙon kafin buɗe WhatsApp." },
      { title: "Canja littafin shago", text: "Yi amfani da Shops don ƙara shago ko canjawa. Kowane shago yana da nasa bayanan." },
      { title: "Karanta tsohon shafi", text: "Yi amfani da Scan book don ɗaukar hoto. Duba sunaye da kuɗi kafin ajiya." },
    ],
  },
  ig: {
    name: "Nduzi Tolu", next: "Nzọụkwụ ọzọ", back: "Laghachi", finish: "Mechaa", close: "Mechie nduzi", guide: "Nduzi",
    steps: [
      { title: "Gwa akwụkwọ gị okwu", text: "Pịa Talk am ka ị dekọọ ụgwọ ma ọ bụ ịkwụ ụgwọ. Lelee ihe niile tupu ịchekwa." },
      { title: "Chọta onye ahịa", text: "Mepee aha ka ị hụ ụgwọ ya na ihe e dekọrọ." },
      { title: "Lelee ihe ncheta", text: "Mepee Today ka ị hụ ndị oge ha ruru. Lelee ozi tupu imepe WhatsApp." },
      { title: "Gbanwee akwụkwọ ụlọ ahịa", text: "Jiri Shops tinye ma ọ bụ gbanwee ụlọ ahịa. Ụlọ ahịa ọ bụla nwere ndekọ nke ya." },
      { title: "Gụọ ibe ochie", text: "Jiri Scan book see foto ibe. Lelee aha na ego tupu ịchekwa." },
    ],
  },
};

export function weeklySummaryText(language: Language, people: number, balance: number, payments: number, paid: number): string {
  const amount = formatNaira(balance);
  const received = formatNaira(paid);
  const messages: Record<Language, string> = {
    pcm: `This week, ${people} people dey owe you ${amount}. ${payments} payments came in, worth ${received}. Your book is up to date.`,
    en: `Your book shows ${people} people owe you ${amount}. This week you received ${payments} payments worth ${received}.`,
    yo: `Àwọn ènìyàn ${people} jẹ ọ ní gbèsè ${amount}. Ní ọ̀sẹ̀ yìí, o gba ìsanwó ${payments} tó jẹ́ ${received}.`,
    ha: `Mutane ${people} suna bin ka bashin ${amount}. A wannan makon ka karɓi biyan kuɗi ${payments} na ${received}.`,
    ig: `Mmadụ ${people} ji gị ụgwọ ${amount}. N'izu a ị natara ugwo ${payments} ruru ${received}.`,
  };
  return messages[language];
}
