/**
 * What each step of the chat walkthrough says, [az, en]. Internal: read by the founders, not by users.
 * The D numbers are the decisions in the spec "UGCMarket Chat: v1 spec".
 */
type Text = [az: string, en: string];
export type Step = { name: Text; title: Text; text: Text; questions: [id: string, az: string, en: string][] };

export const STEPS: Step[] = [
  {
    name: ["Müraciət", "Application"],
    title: [
      "Aysel üç elana müraciət edib, söhbət hələ yoxdur",
      "Aysel has applied to three listings, there is no chat yet",
    ],
    text: [
      "Brend müraciətə baxır. Telefon və e-poçt görünmür. Kreator hələ yaza bilmir, çünki brend onu nə seçib, nə də ona yazıb.",
      "The brand looks at the application. No phone or e-mail is shown. The creator cannot write yet, because the brand has neither accepted nor written.",
    ],
    questions: [
      [
        "D3",
        "Kreator müraciətdən dərhal sonra yaza bilməsin",
        "The creator cannot write right after applying",
      ],
      ["D7", "Instagram qalır, əsas düymə söhbətdir", "Instagram stays, chat is the main button"],
    ],
  },
  {
    name: ["Brend yazır", "Brand writes"],
    title: ["Brend seçməzdən əvvəl sual verir", "The brand asks before accepting"],
    text: [
      "Telefon zəngini bu addım əvəz edir: brend sualını yazır, sonra qərar verir. Komandadakı hər kəs söhbəti görür. Hər elanın öz söhbəti var: Aysel üç elana müraciət edib, bu söhbət yalnız səhər yeməyi elanı üçündür.",
      "This replaces the phone call: the brand asks first and decides after. Everyone in the brand team sees the chat. Each listing has its own chat: Aysel applied to three, and this one is only about the breakfast listing.",
    ],
    questions: [
      ["D1", "Hər elan üçün ayrıca söhbət", "A separate chat for each listing"],
      ["D2", "Brend seçməzdən əvvəl də yaza bilsin", "The brand can write before accepting"],
    ],
  },
  {
    name: ["E-poçt", "E-mail"],
    title: [
      "Aysel saytda deyil: 10 dəqiqə sonra e-poçt gedir",
      "Aysel is offline: an e-mail goes out after 10 minutes",
    ],
    text: [
      "Mesaj oxunmayıbsa, bir məktub gedir. Söhbət açılana qədər həmin söhbət üçün ikinci məktub getmir. Məktubu açmaq mesajı oxunmuş etmir, yalnız söhbəti açmaq edir. Məktubdakı düyməni basın.",
      "If the message is still unread, one e-mail goes out. No second e-mail for that chat until it is opened. Opening the e-mail does not mark the message as seen, only opening the chat does. Press the button in the e-mail.",
    ],
    questions: [
      ["D8", "10 dəqiqə, söhbət açılana qədər bir məktub", "10 minutes, one e-mail until the chat is opened"],
    ],
  },
  {
    name: ["Cavab", "Reply"],
    title: ["Aysel cavab yazır", "Aysel replies"],
    text: [
      "Brend yazdığı üçün kreator artıq cavab verə bilir. Yuxarıda brendin adətən nə qədər tez cavab verdiyi yazılıb. Kreator brendin adını görür, əməkdaşın adını yox.",
      "The creator can answer because the brand wrote first. The top line says how fast this brand usually replies. The creator sees the brand name, not the employee.",
    ],
    questions: [
      ["D5", "Əməkdaşın adını yalnız komanda görsün", "Only the team sees who wrote"],
      ["D11", "Cavab müddəti hər iki tərəfə görünsün", "Reply time is shown to both sides"],
      ["D15", "«Oxundu» işarəsi hər iki tərəfdə olsun", "Both sides see when a message was seen"],
    ],
  },
  {
    name: ["Bildiriş icazəsi", "Push permission"],
    title: ["İlk mesajdan sonra bildiriş təklif olunur", "Notifications are offered after the first message"],
    text: [
      "Sayta girən kimi yox, kreator ilk mesajını göndərəndən sonra soruşuruq. iPhone-da əvvəlcə saytı əsas ekrana əlavə etmək lazımdır, ona görə e-poçt əsas kanal olaraq qalır.",
      "We ask after the creator sends a first message, not on arrival. On iPhone the site must first be added to the Home Screen, so e-mail stays the main channel.",
    ],
    questions: [["D10", "İcazəni ilk mesajdan sonra istəyək", "Ask only after the first message"]],
  },
  {
    name: ["Qəbul", "Accept"],
    title: [
      "Brend Ayseli seçir, söhbətdə növbəti addımlar görünür",
      "The brand accepts, next steps appear in the chat",
    ],
    text: [
      "«Qəbul edin» basılanda Mesajlar tabı özü açılır və kreatora seçildiyi barədə mesaj avtomatik gedir: adı, elan və növbəti addım. Əgər əvvəl söhbət olmayıbsa, bu an açılır. Qəbul məktubundakı «Brendlə əlaqə saxlayın» addımı da bura aparır.",
      "Accepting switches to the Messages tab by itself and sends the creator a message that they were picked: their name, the listing and the next step. If there was no chat before, it opens now. The contact step in the acceptance e-mail leads here too.",
    ],
    questions: [["D4", "Qəbul ediləndə söhbət avtomatik açılsın", "Accepting opens the chat automatically"]],
  },
  {
    name: ["Şərtlər", "Terms"],
    title: [
      "Tarix, video və ödəniş söhbətdə razılaşdırılır",
      "Date, video and payment are agreed in the chat",
    ],
    text: [
      "Danışıq yazılı qalır, komandada başqa əməkdaş davam edə bilir. İmtina edilən müraciətin söhbəti bağlanır və kreator orada yaza bilmir, digər elanların söhbətləri davam edir. İlk versiyada yalnız mətn və link göndərilir. Ödəniş yenə platformadan kənardadır.",
      "Everything stays in writing and a colleague can pick it up. Declining an application closes its chat, so the creator cannot write there. Chats about other listings go on. The first version carries text and links only. Payment still happens outside the platform.",
    ],
    questions: [
      ["D6", "İlk versiyada yalnız mətn və link", "Text and links only in v1"],
      ["D14", "Mesajda nömrə yazmaq qadağan olmasın", "Numbers typed in a message are allowed"],
    ],
  },
  {
    name: ["Push", "Push"],
    title: ["Telefona bildiriş gəlir", "A notification arrives on the phone"],
    text: [
      "Brend yazanda bildiriş dərhal gəlir. Bildirişə toxunun, söhbət açılacaq. Söhbət açılmasa, 10 dəqiqə sonra e-poçt da gedir.",
      "When the brand writes, the notification arrives at once. Tap it to open the chat. If it is not opened, the e-mail still follows after 10 minutes.",
    ],
    questions: [
      [
        "D9",
        "Bildiriş saatları: brend 09:00–20:00, kreator 09:00–22:00",
        "Quiet hours: brand 09:00–20:00, creator 09:00–22:00",
      ],
    ],
  },
  {
    name: ["Brend gecikir", "Brand is late"],
    title: ["Axşam yazılan mesaj brendi narahat etmir", "An evening message does not disturb the brand"],
    text: [
      "Aysel saat 21:40-da yazır. Brendə məktub səhər saat 09:00-da gedir. 24 saat cavab olmasa, brend admin paneldə «cavab gözləyir» siyahısına düşür.",
      "Aysel writes at 21:40. The brand gets the e-mail at 09:00 the next morning. After 24 hours without an answer the chat appears in the admin waiting list.",
    ],
    questions: [["D9", "Brendə yalnız iş saatlarında yazaq", "Reach brands in working hours only"]],
  },
  {
    name: ["Link istəyi", "Link request"],
    title: ["Brend paylaşım linkini istəyir", "The brand asks for the post link"],
    text: [
      "Qəbuldan sonra link hələ yoxdursa, brendin söhbətində «Paylaşım linkini istəyin» düyməsi olur. Kreator istəyin altındakı düymə ilə linki əlavə edir və ya hazır olmadığını yazır. İstək mesaj kimi çatdırılır: push və ya e-poçt. 24 saatda bir dəfə göndərmək olar.",
      "After accepting, the brand's chat has an «Ask for the post link» button until the link is there. The creator adds it with the button under the request, or writes that it is not ready. The request is delivered like a message: push or e-mail. It can be sent once every 24 hours.",
    ],
    questions: [],
  },
  {
    name: ["Video", "Video"],
    title: ["Paylaşım linki söhbətdə görünür", "The post link shows up in the chat"],
    text: [
      "Aysel paylaşım linkini söhbətdən və ya Müraciətlərim bölməsindən əlavə edir. Brend paylaşımı söhbətdə görür. Linki dəyişmək və rəqəmlər indiki kimi işləyir.",
      "Aysel adds the post link from the chat or from her applications. The brand sees the post in the chat. Replacing the link and the numbers work as they do today.",
    ],
    questions: [["D12", "Söhbət videodan sonra da açıq qalsın", "The chat stays open after the video"]],
  },
  {
    name: ["Şikayət", "Report"],
    title: ["Problem olsa: şikayət və bloklama", "If something goes wrong: report and block"],
    text: [
      "Hər iki tərəf söhbətin menyusundan şikayət edə bilər. Komandamız söhbəti yalnız şikayət olduqda oxuyur və hər baxış qeydə alınır.",
      "Either side can report from the chat menu. Our team reads a chat only after a report, and every opening is logged.",
    ],
    questions: [["D13", "Söhbəti yalnız şikayət olduqda oxuyaq", "We read a chat only when it is reported"]],
  },
  {
    name: ["Admin", "Admin"],
    title: [
      "Admin panel: kim cavab gözləyir, söhbət işləyirmi",
      "Admin panel: who is waiting, is chat working",
    ],
    text: [
      "Birinci yerdə hərəkət tələb edən siyahı: 24 saatdan çox cavabsız qalan söhbətlər. Mesajların mətni burada görünmür, yalnız say və vaxt.",
      "The list that needs action comes first: chats unanswered for over 24 hours. Message text is not shown here, only counts and times.",
    ],
    questions: [
      ["D11", "Hər iki tərəfin cavab müddətini ölçək", "Measure reply time on both sides"],
      [
        "D16",
        "Statistika admin paneldə, davranış PostHog-da",
        "Numbers in the admin panel, behaviour in PostHog",
      ],
    ],
  },
];
