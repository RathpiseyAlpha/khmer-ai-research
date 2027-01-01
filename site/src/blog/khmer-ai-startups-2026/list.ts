/**
 * Private companies, independent developers and open projects that build AI for the Khmer language.
 * Checked on 31 December 2026 and frozen: a snapshot of the year, like the 2026 catalogue.
 *
 * Every text is [English, Khmer]. `date` and `event` say what was proved, not when the work began.
 * `seen` is only the first trace we found, so it never counts as new. No proof, no date.
 * `claim` is what the maker says about their own product. `maker` is empty when no page we opened names one.
 */
export type Pair = [en: string, km: string];
export type Field = 'speech' | 'reading' | 'writing' | 'assistant' | 'work' | 'learning' | 'safety';
export type Kind = 'company' | 'person' | 'code';
export type Event = 'started' | 'opened' | 'app' | 'code' | 'seen';
export interface Entry {
  id: string; name: string; maker: string; field: Field; kind: Kind; url: string;
  date?: string; event?: Event; place?: Pair;
  what: Pair; price?: Pair; claim?: Pair; note?: Pair;
  sources?: [name: string, url: string][];
}

const PP: Pair = ['Phnom Penh', 'ភ្នំពេញ'];
const KH: Pair = ['Cambodia', 'កម្ពុជា'];
const FREE: Pair = ['Free', 'ឥតគិតថ្លៃ'];
const fw = (slug: string): [string, string] => ['FORWHAT', `https://forwhatai.com/use-case/${slug}`];
const tc = (slug: string): [string, string] => ['Technology Cambodia', `https://tech-cambodia.com/articles/${slug}`];
const ios = (slug: string): [string, string] => ['App Store', `https://apps.apple.com/us/app/${slug}`];
const play = (id: string): [string, string] => ['Google Play', `https://play.google.com/store/apps/details?id=${id}`];
const git = (repo: string): [string, string] => ['GitHub', `https://github.com/${repo}`];

export const ENTRIES: Entry[] = [
  // Speech, subtitles and dubbing
  {
    id: 'smean', name: 'Smean (ស្មៀន)', maker: 'San Sethisak, Phay Somethe, Sean Sophaltheany, Un Sreypech, Leng Kimtry', field: 'speech', kind: 'company', place: PP,
    url: 'https://www.smean.ai', date: '2026-03', event: 'opened',
    what: ['Writes down meetings, interviews and calls in Khmer and English, then summarises and translates them. It also makes live captions, subtitles and Khmer voices, and has an API.',
      'សរសេរកិច្ចប្រជុំ បទសម្ភាសន៍ និងការហៅទូរសព្ទជាភាសាខ្មែរ និងអង់គ្លេស រួចសង្ខេប និងបកប្រែ។ ក៏ធ្វើអក្សររត់ផ្ទាល់ពេលនិយាយ អក្សររត់លើវីដេអូ និងសំឡេងខ្មែរ ហើយមាន API ផងដែរ។'],
    price: ['From $5 for 30 days', 'ចាប់ពី $5 សម្រាប់ 30 ថ្ងៃ'],
    claim: ['98% accuracy on clear audio, 3.26% character errors on phone calls.', 'ត្រឹមត្រូវ 98% លើសំឡេងច្បាស់ និងខុសតួអក្សរ 3.26% លើការហៅទូរសព្ទ។'],
    note: ['Founded in early 2025. Its live translation, Smean Prism, was used at FrancoTech in November 2026.', 'បង្កើតនៅដើមឆ្នាំ 2025។ ប្រព័ន្ធបកប្រែផ្ទាល់ Smean Prism របស់ខ្លួន ត្រូវបានប្រើក្នុង FrancoTech នៅខែវិច្ឆិកា ឆ្នាំ 2026។'],
    sources: [['CC Times', 'https://kh.cc-times.com/posts/32084'], ['Kiripost', 'https://kiripost.com/stories/making-ai-listen-to-khmer-the-problem-smean-ai-is-trying-to-solve'], ['AUPP', 'https://www.aupp.edu.kh/introducing-aupps-eagle-of-the-month-san-sethisak/'], ['Plug and Play', 'https://www.plugandplayapac.com/post/cambodia-batch3-announcement']],
  },
  {
    id: 'brachum', name: 'Brachum', maker: 'Khov Ty Victor, Pen Pichponleur', field: 'speech', kind: 'company', place: PP,
    url: 'https://brachum.ai', date: '2026-03', event: 'started',
    what: ['Records or receives a meeting in mixed Khmer and English, and returns a transcript, a summary and a list of tasks.', 'ថត ឬទទួលសំឡេងប្រជុំដែលលាយភាសាខ្មែរ និងអង់គ្លេស រួចផ្ដល់អត្ថបទចម្លង សេចក្ដីសង្ខេប និងបញ្ជីកិច្ចការត្រូវធ្វើ។'],
    price: ['120 free minutes a month', 'ឥតគិតថ្លៃ 120 នាទីក្នុងមួយខែ'],
    claim: ['More than 5,000 sign-ups and 3,300 hours of audio by September.', 'អ្នកចុះឈ្មោះជាង 5,000 នាក់ និងសំឡេងជាង 3,300 ម៉ោង គិតត្រឹមខែកញ្ញា។'],
    sources: [tc('co-founder-of-brachum-khmer-app'), ios('brachum-ai-meeting-notes/id6767234366')],
  },
  {
    id: 'kiri', name: 'Kiri TTS', maker: 'Blizzer', field: 'speech', kind: 'company', place: PP,
    url: 'https://www.kiritts.com', date: '2025-10-28', event: 'seen',
    what: ['Reads Khmer and English text aloud, copies voices, writes down speech, and adds subtitles or a new voice to videos. It also has a Chrome extension and an API.',
      'អានអត្ថបទខ្មែរ និងអង់គ្លេសជាសំឡេង ចម្លងសំឡេងមនុស្ស បម្លែងសំឡេងទៅជាអក្សរ និងដាក់អក្សររត់ ឬសំឡេងថ្មីលើវីដេអូ។ ក៏មានកម្មវិធីបន្ថែមសម្រាប់ Chrome និង API ផងដែរ។'],
    price: ['Free plan, then from $2.99 a month', 'មានគម្រោងឥតគិតថ្លៃ បន្ទាប់មកចាប់ពី $2.99 ក្នុងមួយខែ'],
    note: ['The company says it launched in 2025. A new voice model came out on 12 April 2026, and an API for live speech on 22 August.',
      'ក្រុមហ៊ុនថាវាចេញនៅឆ្នាំ 2025។ គំរូសំឡេងថ្មីចេញនៅថ្ងៃទី 12 ខែមេសា ឆ្នាំ 2026 ហើយ API សម្រាប់សំឡេងផ្ទាល់ ចេញនៅថ្ងៃទី 22 ខែសីហា។'],
    sources: [['Blizzer', 'https://www.blizzer.tech/about'], ['Blizzer, April', 'https://www.blizzer.tech/blog/introducing-kiritts'], ['Blizzer, August', 'https://www.blizzer.tech/blog/introducing-kiri-streaming-api'], ['Khmer Coders', 'https://khmercoder.com/showcase/kiri-tts'], fw('kiri-tts-turns-your-khmer-script-into-a-video-voiceover')],
  },
  {
    id: 'kiri-s2s', name: 'Kiri-S2S', maker: 'Blizzer', field: 'speech', kind: 'company', place: PP,
    url: 'https://www.blizzer.tech/blog/introducing-kiri-s2s', date: '2026-07-23', event: 'opened',
    what: ['An assistant to talk with: it hears spoken Khmer or English and answers aloud. A test version for research.',
      'ជំនួយការសម្រាប់ជជែកដោយសំឡេង៖ វាស្ដាប់ភាសាខ្មែរ ឬអង់គ្លេស រួចឆ្លើយតបជាសំឡេង។ ជាកំណែសាកល្បងសម្រាប់ការស្រាវជ្រាវ។'],
    claim: ['The first real-time speech-to-speech AI model for Khmer, with no written step in between.', 'គំរូ AI ដំបូងគេសម្រាប់ភាសាខ្មែរ ដែលស្ដាប់សំឡេង ហើយឆ្លើយជាសំឡេងភ្លាមៗ ដោយមិនបម្លែងជាអក្សរនៅចន្លោះ។'],
    note: ['The model itself is given only to those who ask for access. The demo page showed only an error on 31 December 2026.', 'គំរូនេះផ្ដល់ជូនតែអ្នកដែលស្នើសុំប៉ុណ្ណោះ។ ទំព័រសាកល្បងបង្ហាញតែកំហុសនៅថ្ងៃទី 31 ខែធ្នូ ឆ្នាំ 2026។'],
    sources: [['Hugging Face', 'https://huggingface.co/kiritts/kiri-s2s']],
  },
  {
    id: 'kiri-asr', name: 'Kiri ASR', maker: 'Vanna Mork, Blizzer', field: 'speech', kind: 'code', place: PP,
    url: 'https://www.kiritts.com/research/kiri-asr', date: '2026-12-02', event: 'code',
    what: ['Writes down Khmer and English speech while the person is still talking. It runs on a laptop or in a browser, with no connection once it is downloaded.',
      'សរសេរភាសាខ្មែរ និងអង់គ្លេស ខណៈអ្នកនិយាយកំពុងនិយាយ។ ដំណើរការលើកុំព្យូទ័រយួរដៃ ឬក្នុងកម្មវិធីរុករក ដោយមិនត្រូវការអ៊ីនធឺណិតទេ បន្ទាប់ពីទាញយករួច។'],
    price: FREE,
    claim: ['9.22% wrong Khmer characters for the small model and 8.75% for the medium one, on the public FLEURS recordings.', 'ខុសតួអក្សរខ្មែរ 9.22% សម្រាប់គំរូតូច និង 8.75% សម្រាប់គំរូមធ្យម លើសំឡេងថតសាធារណៈ FLEURS។'],
    note: ['The small model may be used for business. The medium one may not, without a paid licence.', 'គំរូតូចអាចប្រើសម្រាប់អាជីវកម្មបាន។ គំរូមធ្យមមិនអាចទេ លើកលែងតែទិញអាជ្ញាបណ្ណ។'],
    sources: [git('mrrtmob/kiri-asr'), ['Hugging Face', 'https://huggingface.co/kiritts']],
  },
  {
    id: 'kamvox', name: 'KamVox', maker: '', field: 'speech', kind: 'person',
    url: 'https://www.kamvox.app', date: '2026-10', event: 'seen',
    what: ['Reads Khmer text aloud, copies your own voice, writes subtitles and edits Word files. It works on your own computer, without an account.', 'អានអត្ថបទខ្មែរជាសំឡេង ចម្លងសំឡេងរបស់អ្នក សរសេរអក្សររត់ និងកែឯកសារ Word។ ដំណើរការក្នុងកុំព្យូទ័ររបស់អ្នក ដោយមិនបាច់មានគណនី។'],
    price: FREE, sources: [fw('kamvox-gives-khmer-creators-free-voiceovers-voice-cloning-and-subtitles')],
  },
  {
    id: 'onesolution', name: 'OneSolutionKH AI', maker: 'OneSolutionKH', field: 'speech', kind: 'company', place: PP,
    url: 'https://forwhatai.com/use-case/onesolutionkh-ai-offers-khmer-chat-voice-clone-and-talking-avatars',
    what: ['Khmer voice copying, speech to text, talking avatars and chat on the company’s own computers.', 'ចម្លងសំឡេងខ្មែរ បម្លែងសំឡេងទៅជាអក្សរ រូបតំណាងចេះនិយាយ និងការជជែក ដោយប្រើកុំព្យូទ័ររបស់ក្រុមហ៊ុនផ្ទាល់។'],
    note: ['The site worked on 26 October, says the directory FORWHAT. On 31 December its address showed only an error page.', 'បញ្ជី FORWHAT ថាគេហទំព័រដំណើរការនៅថ្ងៃទី 26 ខែតុលា។ នៅថ្ងៃទី 31 ខែធ្នូ អាសយដ្ឋាននេះបង្ហាញតែទំព័រកំហុស។'],
  },
  {
    id: 'lynx', name: 'LynxTTS', maker: 'Zhihao Wu', field: 'speech', kind: 'person',
    url: 'https://lynxtts.com', date: '2026-10-01', event: 'app',
    what: ['Reads Khmer, English and Chinese text aloud on the web, iPhone and iPad, and has an API.', 'អានអត្ថបទខ្មែរ អង់គ្លេស និងចិនជាសំឡេង លើវេបសាយ iPhone និង iPad ហើយមាន API។'],
    price: ['2,000 free credits to start', 'ឥណទានឥតគិតថ្លៃ 2,000 សម្រាប់ចាប់ផ្ដើម'], sources: [ios('lynxtts-text-to-speech/id6810887821')],
  },
  {
    id: 'live-interpreter', name: 'Live Interpreter', maker: 'Eng Kimhour, Techversed', field: 'speech', kind: 'person',
    url: 'https://apps.apple.com/us/app/live-interpreter-by-techversed/id6844901359', date: '2026-12-10', event: 'app',
    what: ['Listens to a television or a speaker in one of 29 languages and says each sentence in Khmer moments later. It also interprets a conversation both ways.', 'ស្ដាប់ទូរទស្សន៍ ឬអ្នកនិយាយក្នុងភាសាណាមួយក្នុងចំណោម 29 ភាសា រួចនិយាយប្រយោគនីមួយៗជាភាសាខ្មែរបន្ទាប់ពីនោះបន្តិច។ វាក៏បកប្រែការសន្ទនាទៅមកបានដែរ។'],
    price: ['From $4.99 a month', 'ចាប់ពី $4.99 ក្នុងមួយខែ'],
  },
  {
    id: 'somleng', name: 'Somleng AI', maker: 'Moek Thona', field: 'speech', kind: 'person',
    url: 'https://apps.apple.com/us/app/somleng-ai/id6798907659', date: '2026-08-25', event: 'app',
    what: ['Writes down what is said in a video, translates it into Khmer subtitles and mixes in a Khmer voice track.', 'សរសេរអ្វីដែលគេនិយាយក្នុងវីដេអូ បកប្រែជាអក្សររត់ខ្មែរ និងបញ្ចូលសំឡេងខ្មែរ។'],
  },
  {
    id: 'somlengsrt', name: 'SomlengSRT', maker: 'Tep Sothea', field: 'speech', kind: 'person',
    url: 'https://khmercoder.com/showcase/somlengsrtbot',
    what: ['A bot that writes down Khmer speech as a subtitle file, ready for video editors such as CapCut and DaVinci Resolve.', 'Bot ដែលសរសេរសំឡេងនិយាយខ្មែរជាឯកសារអក្សររត់ សម្រាប់យកទៅប្រើក្នុងកម្មវិធីកាត់តវីដេអូ ដូចជា CapCut និង DaVinci Resolve។'],
    sources: [['Khmer Coders', 'https://khmercoder.com/@sophasum/articles/39790649']],
  },
  {
    id: 'aihub', name: 'AI Hub', maker: 'Sunnguon Taing', field: 'speech', kind: 'person',
    url: 'https://apps.apple.com/kh/app/ai-hub-remote/id6817760737', date: '2026-11-05', event: 'app',
    what: ['Interprets live between Khmer and six other languages, takes meeting notes and answers questions about your documents. The iPhone app works together with a program on a computer.', 'បកប្រែផ្ទាល់មាត់រវាងភាសាខ្មែរ និងភាសាប្រាំមួយទៀត កត់ត្រាកិច្ចប្រជុំ និងឆ្លើយសំណួរអំពីឯកសាររបស់អ្នក។ កម្មវិធីលើ iPhone ដំណើរការជាមួយកម្មវិធីក្នុងកុំព្យូទ័រ។'],
  },
  {
    id: 'sthang', name: 'Sthang Studio', maker: 'Sthang Co., Ltd.', field: 'speech', kind: 'company',
    url: 'https://github.com/Sthang-Co-Ltd/Sthang-Studio', date: '2026-08-23', event: 'code',
    what: ['A desktop studio for Khmer video captions, in public beta, with export to CapCut. It uses the user’s own key to Google’s Gemini. The code is open.', 'កម្មវិធីកុំព្យូទ័រសម្រាប់ធ្វើអក្សររត់ខ្មែរលើវីដេអូ កំពុងសាកល្បងជាសាធារណៈ ហើយនាំចេញទៅ CapCut បាន។ វាប្រើសោ Gemini របស់ Google ដែលអ្នកប្រើប្រាស់មានផ្ទាល់ខ្លួន។ កូដបើកចំហ។'],
    price: FREE,
  },
  {
    id: 'samleng', name: 'Samleng', maker: 'Tang Heng', field: 'speech', kind: 'code', place: KH,
    url: 'https://samleng.horizxon.tech/', date: '2026-11-05', event: 'code',
    what: ['A small open Khmer voice that runs on an ordinary computer, with a public test of 320 sentences.', 'គំរូសំឡេងខ្មែរតូចមួយដែលបើកចំហ ដំណើរការលើកុំព្យូទ័រធម្មតា ព្រមទាំងការសាកល្បងសាធារណៈ 320 ប្រយោគ។'],
    price: FREE, claim: ['4.9% of characters misread, against 2.2% for Gemini 3.8 TTS.', 'អានខុសតួអក្សរ 4.9% ធៀបនឹង 2.2% របស់ Gemini 3.8 TTS។'], sources: [git('tangheng05/samleng-tts')],
  },
  {
    id: 'kroma', name: 'Kroma Studio', maker: 'Chhun Mengheang', field: 'speech', kind: 'code',
    url: 'https://heang-dev.github.io/kroma/', date: '2026-11-26', event: 'code',
    what: ['A desktop app that translates a video’s subtitles into Khmer and gives each character a voice.', 'កម្មវិធីកុំព្យូទ័រដែលបកប្រែអក្សររត់ក្នុងវីដេអូជាភាសាខ្មែរ និងផ្ដល់សំឡេងដល់តួអង្គម្នាក់ៗ។'],
    price: FREE, sources: [git('Heang-Dev/KROMA.STUDIO')],
  },
  {
    id: 'speechlab', name: 'speechlab', maker: 'im4tta', field: 'speech', kind: 'code',
    url: 'https://github.com/im4tta/speechlab', date: '2026-08-13', event: 'code',
    what: ['Brings several open speech engines together in one offline studio tuned for Khmer, with podcast editing and dubbing.', 'ប្រមូលម៉ាស៊ីនសំឡេងបើកចំហជាច្រើនក្នុងស្ទូឌីយោតែមួយ ដែលប្រើបានដោយគ្មានអ៊ីនធឺណិត និងកែតម្រូវសម្រាប់ភាសាខ្មែរ ព្រមទាំងការកែផតខាស និងបញ្ចូលសំឡេង។'], price: FREE,
  },
  {
    id: 'bondeth', name: 'Bondeth AI', maker: 'Rithy Bondeth', field: 'speech', kind: 'code',
    url: 'https://github.com/RithyBondeth/Bondeth-AI', date: '2026-10-13', event: 'code',
    what: ['Khmer and English speech to text, text to speech and voice copying. Not yet in production, its page says.', 'បម្លែងសំឡេងទៅជាអក្សរ អក្សរទៅជាសំឡេង និងចម្លងសំឡេង ជាភាសាខ្មែរ និងអង់គ្លេស។ ទំព័ររបស់វាថាមិនទាន់ដាក់ឱ្យប្រើប្រាស់ពេញលេញទេ។'], price: FREE,
  },
  {
    id: 'khmer-xtts', name: 'Khmer TTS', maker: 'Hel Mab', field: 'speech', kind: 'code', place: PP,
    url: 'https://khmer-xtts.vercel.app', date: '2026-11-17', event: 'code',
    what: ['Copies a voice from a five-second clip, reads Khmer articles aloud and turns them into short videos, on the user’s own computer.', 'ចម្លងសំឡេងពីឃ្លីបប្រាំវិនាទី អានអត្ថបទខ្មែរឮៗ និងបម្លែងទៅជាវីដេអូខ្លីៗ ក្នុងកុំព្យូទ័ររបស់អ្នកប្រើប្រាស់ផ្ទាល់។'],
    price: FREE, sources: [git('HELMAB/khmer-xtts')],
  },
  {
    id: 'troryong', name: 'TrorYong ASR (ត្រយ៉ង)', maker: 'Khun Kimang, KrorngAI', field: 'speech', kind: 'code',
    url: 'https://huggingface.co/KrorngAI/TrorYongASR2-small', date: '2026-02-20', event: 'code',
    what: ['Writes down Khmer and English speech, and translates it from one language to the other. For developers, who can also train it further.',
      'សរសេរសំឡេងនិយាយខ្មែរ និងអង់គ្លេសជាអក្សរ ព្រមទាំងបកប្រែពីភាសាមួយទៅភាសាមួយទៀត។ សម្រាប់អ្នកអភិវឌ្ឍ ដែលអាចបង្ហាត់វាបន្តបានផងដែរ។'],
    price: FREE,
    claim: ['36.70% of Khmer words wrong for the small model, on the public FLEURS recordings.', 'ខុសពាក្យខ្មែរ 36.70% សម្រាប់គំរូតូច លើសំឡេងថតសាធារណៈ FLEURS។'],
    note: ['The figure is for the second version, described on 19 October 2026. It counts words, not characters. The model may be used for business.',
      'តួលេខនេះសម្រាប់កំណែទីពីរ ដែលបានពិពណ៌នានៅថ្ងៃទី 19 ខែតុលា ឆ្នាំ 2026។ វារាប់ជាពាក្យ មិនមែនជាតួអក្សរទេ។ គំរូនេះអាចប្រើសម្រាប់អាជីវកម្មបាន។'],
    sources: [['PyPI', 'https://pypi.org/project/tror-yong-asr/#history'], git('Kimang18/KrorngAI'), ['KrorngAI', 'https://kimang18.github.io/krorngai-blog/TrorYongASR2/']],
  },
  {
    id: 'sota', name: 'Sota (សោតៈ)', maker: 'Ing Muyleang', field: 'speech', kind: 'person', place: PP,
    url: 'https://muyleanging.github.io/sota-web/', date: '2026-11-10', event: 'code',
    what: ['Writes down spoken Khmer and English with a model small enough for a phone without internet. Still in development, with a demo to try.', 'សរសេរសំឡេងនិយាយខ្មែរ និងអង់គ្លេសជាអក្សរ ដោយប្រើគំរូតូចល្មមសម្រាប់ទូរសព្ទដែលគ្មានអ៊ីនធឺណិត។ កំពុងអភិវឌ្ឍនៅឡើយ ហើយមានកំណែសាកល្បង។'],
    price: FREE, claim: ['7.81% of characters wrong on FLEURS, a public test.', 'ខុសតួអក្សរ 7.81% លើ FLEURS ដែលជាការសាកល្បងសាធារណៈ។'],
    note: ['To download the model you must sign in to Hugging Face and accept its terms.', 'ដើម្បីទាញយកគំរូ អ្នកត្រូវចូលគណនី Hugging Face ហើយយល់ព្រមតាមលក្ខខណ្ឌ។'],
    sources: [['Hugging Face', 'https://huggingface.co/muyleanging/Sota-ASR-Khmer-26M-ONNX'], git('MuyleangIng/sota-web')],
  },
  {
    id: 'voxpocket', name: 'VoxPocket', maker: 'Ing Muyleang', field: 'speech', kind: 'code', place: PP,
    url: 'https://muyleanging.github.io/voxpocket-web/', date: '2026-11-08', event: 'code',
    what: ['Reads Khmer aloud, also when English words are mixed in. It copies a voice from a short clip or designs a new one from a description.', 'អានភាសាខ្មែរឮៗ ទោះមានពាក្យអង់គ្លេសលាយក៏ដោយ។ វាចម្លងសំឡេងពីឃ្លីបខ្លីមួយ ឬបង្កើតសំឡេងថ្មីតាមការពិពណ៌នា។'],
    price: FREE, note: ['The maker asks users never to imitate real people with it.', 'អ្នកបង្កើតសុំកុំឱ្យប្រើវាត្រាប់តាមមនុស្សពិត។'],
    sources: [['Hugging Face', 'https://huggingface.co/muyleanging/VoxPocket-TTS-Khmer'], git('MuyleangIng/voxpocket-web')],
  },
  {
    id: 'khmertts-open', name: 'KhmerTTS-OpenSource', maker: 'Ing Muyleang', field: 'speech', kind: 'code', place: PP,
    url: 'https://github.com/MuyleangIng/KhmerTTS-OpenSource', date: '2026-04-23', event: 'code',
    what: ['Khmer text to speech with voice copying and subtitles.', 'បម្លែងអត្ថបទខ្មែរទៅជាសំឡេង ព្រមទាំងចម្លងសំឡេង និងអក្សររត់។'], price: FREE,
  },
  {
    id: 'khmerdub-ai', name: 'KhmerDub-AI', maker: 'Mon Makara', field: 'speech', kind: 'code',
    url: 'https://github.com/MonMakara/KhmerDub-AI', date: '2026-11-17', event: 'code',
    what: ['Dubs videos into Khmer.', 'បញ្ចូលសំឡេងខ្មែរក្នុងវីដេអូ។'], price: FREE,
  },
  {
    id: 'khmerdub', name: 'KhmerDub', maker: 'Srun Lyheang', field: 'speech', kind: 'code', place: KH,
    url: 'https://github.com/SrunLyheang/KhmerDub', date: '2026-12-19', event: 'code',
    what: ['Translates foreign dramas and other videos into a Khmer voice track.', 'បកប្រែរឿងភាគបរទេស និងវីដេអូផ្សេងៗ ទៅជាសំឡេងខ្មែរ។'], price: FREE,
  },
  {
    id: 'dub-skills', name: 'khmer-dub-skills', maker: 'San Nimith', field: 'speech', kind: 'code',
    url: 'https://github.com/realsannimith/khmer-dub-skills', date: '2026-10-31', event: 'code',
    what: ['Instructions that let an AI coding assistant dub clips into Khmer and write Khmer subtitles.', 'ការណែនាំដែលឱ្យជំនួយការ AI សរសេរកូដ បញ្ចូលសំឡេងខ្មែរក្នុងឃ្លីប និងសរសេរអក្សររត់ខ្មែរ។'], price: FREE,
  },
  {
    id: 'khmer-voice', name: 'khmer-voice', maker: 'mrryoutchengdev', field: 'speech', kind: 'code',
    url: 'https://pypi.org/project/khmer-voice/', date: '2026-12-29', event: 'code',
    what: ['A Python toolkit for Khmer speech and voice copying, built on the open model VoxCPM2.', 'ឧបករណ៍ Python សម្រាប់បង្កើតសំឡេងខ្មែរ និងចម្លងសំឡេង ដែលសង់លើគំរូបើកចំហ VoxCPM2។'], price: FREE,
  },

  // Reading pages and documents
  {
    id: 'nextocr', name: 'NextOCR', maker: 'Danh Hong', field: 'reading', kind: 'person', place: KH,
    url: 'https://nextocr.org', date: '2026-06-12', event: 'seen',
    what: ['Reads Khmer from pictures and PDF files, with a focus on old books. It needs no graphics card and can be installed inside an organisation.', 'អានអក្សរខ្មែរពីរូបភាព និងឯកសារ PDF ដោយផ្ដោតលើសៀវភៅចាស់ៗ។ មិនត្រូវការកាតក្រាហ្វិកទេ ហើយអាចដំឡើងផ្ទៃក្នុងស្ថាប័នបាន។'],
    price: ['Free for 3 images a session, Pro $12 a month', 'ឥតគិតថ្លៃ 3 រូបក្នុងមួយលើក, Pro $12 ក្នុងមួយខែ'],
    claim: ['1 mistake against 20 for an older kind of system, on 8 lines of a song from the 1950s.', 'ខុស 1 កន្លែង ធៀបនឹង 20 របស់ប្រព័ន្ធបែបចាស់ លើ 8 បន្ទាត់នៃចម្រៀងមួយពីទសវត្សរ៍ 1950។'],
    sources: [['DEV', 'https://dev.to/danh_hong_2ad24e11dd9a198/why-nextocr-beats-gemini-on-pre-1953-khmer-printed-books-4k5'], fw('nextocr-reads-khmer-scans-and-old-manuscripts-on-a-cpu')],
  },
  {
    id: 'angkor-intelligence', name: 'Angkor Intelligence', maker: 'Angkor Intelligence', field: 'reading', kind: 'company', place: PP,
    url: 'https://angkor-ai.com',
    what: ['Reads Khmer decrees, land titles, identity cards and handwriting, and translates them. It also licenses a Khmer keyboard that predicts words.', 'អានក្រឹត្យ ប័ណ្ណកម្មសិទ្ធិដីធ្លី អត្តសញ្ញាណប័ណ្ណ និងអក្សរសរសេរដៃជាភាសាខ្មែរ រួចបកប្រែ។ ក៏ផ្ដល់អាជ្ញាបណ្ណក្ដារចុចខ្មែរដែលចេះទាយពាក្យផងដែរ។'],
    price: ['3 free pages, then $0.10 a page or less', 'ឥតគិតថ្លៃ 3 ទំព័រ បន្ទាប់មក $0.10 ក្នុងមួយទំព័រ ឬថោកជាង'],
    claim: ['3.46% character errors on government documents.', 'ខុសតួអក្សរ 3.46% លើឯកសាររដ្ឋាភិបាល។'], sources: [fw('angkor-ocr-turns-khmer-land-titles-and-decrees-into-text')],
  },
  {
    id: 'pdf-scanner', name: 'Khmer PDF Scanner', maker: 'Neak Bunhak', field: 'reading', kind: 'person',
    url: 'https://apps.apple.com/us/app/khmer-pdf-scanner/id6772073675', date: '2026-05-26', event: 'app',
    what: ['Scans paper with an iPhone and takes out the Khmer and English text.', 'ស្កេនក្រដាសដោយ iPhone រួចដកយកអក្សរខ្មែរ និងអង់គ្លេស។'],
  },
  {
    id: 'khmerlens', name: 'KhmerLens: Khmer OCR Scanner', maker: 'KR Studio', field: 'reading', kind: 'company',
    url: 'https://play.google.com/store/apps/details?id=com.KRSTUDIO.khmerscan', date: '2026-06-25', event: 'app',
    what: ['An Android scanner that reads Khmer text from pictures.', 'កម្មវិធីស្កេនលើ Android ដែលអានអក្សរខ្មែរពីរូបភាព។'],
    note: ['Google Play showed more than 10 downloads.', 'Google Play បង្ហាញការទាញយកជាង 10 ដង។'],
  },
  {
    id: 'khmer-scanner', name: 'Khmer Scanner', maker: 'Titya Eng, Kode4U Tech', field: 'reading', kind: 'person',
    url: 'https://apps.apple.com/us/app/khmer-scanner-pdf-ocr/id6839069528', date: '2026-12-02', event: 'app',
    what: ['Turns photos of paper into clean PDF files and reads the text in them.', 'បម្លែងរូបថតក្រដាសទៅជាឯកសារ PDF ស្អាត និងអានអក្សរក្នុងនោះ។'],
  },
  {
    id: 'khmerocr', name: 'KhmerOCR', maker: 'Seanghay Yath', field: 'reading', kind: 'code', place: KH,
    url: 'https://github.com/seanghay/KhmerOCR', date: '2026-01-07', event: 'code',
    what: ['A fast open Khmer OCR that other projects build on, iAny among them.', 'OCR ខ្មែរបើកចំហដែលដំណើរការលឿន និងជាមូលដ្ឋានសម្រាប់គម្រោងផ្សេងៗ ដូចជា iAny។'], price: FREE,
  },
  {
    id: 'kiri-ocr', name: 'Kiri OCR', maker: 'Vanna Mork, Blizzer', field: 'reading', kind: 'code', place: PP,
    url: 'https://github.com/mrrtmob/kiri-ocr', date: '2026-01-16', event: 'code',
    what: ['A light open library that finds and reads Khmer and English text in pictures of documents.', 'បណ្ណាល័យកូដបើកចំហស្រាល ដែលរក និងអានអក្សរខ្មែរ និងអង់គ្លេសក្នុងរូបភាពឯកសារ។'], price: FREE,
    sources: [['Blizzer', 'https://www.blizzer.tech/blog/building-kiri-ocr-text-detection']],
  },
  {
    id: 'anaksor', name: 'Anaksor OCR', maker: 'Sokheng Din', field: 'reading', kind: 'code',
    url: 'https://ocr.sokhengdin.dev', date: '2026-11-03', event: 'code',
    what: ['Reads Khmer photos, scans and PDF files, and writes the text to Word or a searchable PDF.', 'អានរូបថត ឯកសារស្កេន និង PDF ជាភាសាខ្មែរ រួចរក្សាទុកជា Word ឬ PDF ដែលអាចស្វែងរកបាន។'], price: FREE, sources: [git('SokhengDin/anaksor-ocr')],
  },
  {
    id: 'cambotix', name: 'Cambotix OCR', maker: 'Yoeurn Yan', field: 'reading', kind: 'code', place: KH,
    url: 'https://github.com/Alujack/cambotix.ocr', date: '2026-10-24', event: 'code',
    what: ['Reads Khmer and English text and Cambodian identity cards, offline. An early version, trained on made-up cards only.', 'អានអក្សរខ្មែរ និងអង់គ្លេស ព្រមទាំងអត្តសញ្ញាណប័ណ្ណកម្ពុជា ដោយគ្មានអ៊ីនធឺណិត។ ជាកំណែដំបូង បង្ហាត់លើកាតសិប្បនិម្មិតប៉ុណ្ណោះ។'], price: FREE,
  },
  {
    id: 'tossana', name: 'Tossana (ទស្សនៈ)', maker: 'Ing Muyleang', field: 'reading', kind: 'person', place: PP,
    url: 'https://muyleanging.github.io/tossana-web/', date: '2026-11-11', event: 'code',
    what: ['Describes a photo in Khmer, in one line or in detail, for people who cannot see the screen. A preview.', 'ពិពណ៌នារូបថតជាភាសាខ្មែរ ដោយខ្លី ឬលម្អិត សម្រាប់អ្នកដែលមើលអេក្រង់មិនឃើញ។ ជាកំណែសាកល្បង។'],
    price: FREE, note: ['The maker warns that it can name things that are not in the photo.', 'អ្នកបង្កើតព្រមានថា វាអាចនិយាយអំពីវត្ថុដែលមិនមានក្នុងរូបថត។'],
    sources: [['Hugging Face', 'https://huggingface.co/muyleanging/Tossana-Caption-Khmer'], git('MuyleangIng/tossana-web')],
  },
  {
    id: 'chakkhu', name: 'Chakkhu (ចក្ខុ)', maker: 'Ing Muyleang', field: 'reading', kind: 'code', place: PP,
    url: 'https://muyleanging.github.io/chakkhu-web/', date: '2026-11-09', event: 'code',
    what: ['A small OCR model for Khmer and English, still in development.', 'គំរូ OCR តូចមួយសម្រាប់ភាសាខ្មែរ និងអង់គ្លេស ដែលកំពុងអភិវឌ្ឍ។'], price: FREE,
  },

  // Spelling and typing
  {
    id: 'khmerlang', name: 'KhmerLang', maker: 'Sreang Rathanak', field: 'writing', kind: 'person',
    url: 'https://khmerlang.com', date: '2021-12-12', event: 'app',
    what: ['Checks Khmer spelling on the web, in Word, Chrome, Edge and Firefox. Its phone keyboard turns Latin letters into Khmer.', 'ពិនិត្យអក្ខរាវិរុទ្ធខ្មែរលើវេបសាយ ក្នុង Word, Chrome, Edge និង Firefox។ ក្ដារចុចទូរសព្ទរបស់វាបម្លែងអក្សរឡាតាំងទៅជាអក្សរខ្មែរ។'],
    price: FREE, note: ['The iPhone keyboard came out on 30 July 2026, published by Nexoft. Its code is open.', 'ក្ដារចុច iPhone ចេញនៅថ្ងៃទី 30 ខែកក្កដា ឆ្នាំ 2026 ដោយ Nexoft ជាអ្នកចេញផ្សាយ។ កូដរបស់វាបើកចំហ។'],
    sources: [git('khmerlang'), play('com.rathanak.khmerroman'), ios('khmerlang-keyboard/id6792233688')],
  },
  {
    id: 'nextspell', name: 'NextSpell', maker: 'Danh Hong, E-KHMER Technology', field: 'writing', kind: 'company', place: KH,
    url: 'https://nextspell.com', date: '2019-08-21', event: 'app',
    what: ['Checks Khmer spelling, reads text from pictures and reads it aloud.', 'ពិនិត្យអក្ខរាវិរុទ្ធខ្មែរ អានអក្សរពីរូបភាព និងអានអត្ថបទជាសំឡេង។'],
    price: ['200 words free, $12 a year for 3,000 (in 2023)', 'ឥតគិតថ្លៃ 200 ពាក្យ, $12 ក្នុងមួយឆ្នាំសម្រាប់ 3,000 ពាក្យ (ឆ្នាំ 2023)'],
    claim: ['Found more than 60% of wrong spellings in 2024.', 'រកឃើញពាក្យខុសជាង 60% ក្នុងឆ្នាំ 2024។'],
    note: ['The Android app was last updated in 2023.', 'កម្មវិធី Android ត្រូវបានកែលម្អចុងក្រោយនៅឆ្នាំ 2023។'],
    sources: [['The Phnom Penh Post, ANN', 'https://asianews.network/khmer-unicode-creator-developing-ai-spell-check/'], ['Cambodianess', 'https://cambodianess.com/article/khmer-spell-check-founder-starts-from-scratch']],
  },
  {
    id: 'akhara', name: 'Akhara', maker: 'Kean Vatharo', field: 'writing', kind: 'person',
    url: 'https://apps.apple.com/us/app/akhara-ai-spellcheck-ocr/id6758337109', date: '2026-03-24', event: 'app',
    what: ['Checks Khmer spelling and reads Khmer text from the camera, photos and PDF files.', 'ពិនិត្យអក្ខរាវិរុទ្ធខ្មែរ និងអានអក្សរខ្មែរពីកាមេរ៉ា រូបថត និងឯកសារ PDF។'],
    price: ['Free, with paid plans', 'ឥតគិតថ្លៃ និងមានគម្រោងបង់ប្រាក់'],
  },
  {
    id: 'khemera', name: 'Khemera Keyboard', maker: 'Sokphouthon Ourn', field: 'writing', kind: 'person',
    url: 'https://apps.apple.com/us/app/khemera-keyboard/id6759240414', date: '2026-02-18', event: 'app',
    what: ['An iPhone keyboard for Khmer and English that suggests the next word.', 'ក្ដារចុច iPhone សម្រាប់ភាសាខ្មែរ និងអង់គ្លេស ដែលណែនាំពាក្យបន្ទាប់។'], price: FREE,
  },
  {
    id: 'angkor-keyboard', name: 'Angkor Keyboard', maker: '30th Orbit, Ratanak Sien', field: 'writing', kind: 'company', place: KH,
    url: 'https://angkorkeyboard.com/', date: '2026-07-20', event: 'app',
    what: ['Turns Khmer typed in Latin letters into Khmer script and learns as you type.', 'បម្លែងភាសាខ្មែរវាយជាអក្សរឡាតាំងទៅជាអក្សរខ្មែរ ហើយរៀនពីការវាយរបស់អ្នក។'],
    price: ['Free, extras from $2.99 a month', 'ឥតគិតថ្លៃ មុខងារបន្ថែមចាប់ពី $2.99 ក្នុងមួយខែ'],
    claim: ['The keyboard makes no network connections.', 'ក្ដារចុចនេះមិនភ្ជាប់បណ្ដាញទេ។'],
    sources: [ios('angkor-keyboard/id6776907276'), play('com.angkorkeyboard')],
  },
  {
    id: 'kkeyboard', name: 'KKeyboard', maker: 'Somara AB', field: 'writing', kind: 'company', place: ['Sweden', 'ស៊ុយអែត'],
    url: 'https://www.somara-ab.com/sv/products/kkeyboard', date: '2026-10-30', event: 'app',
    what: ['Types Khmer from Latin letters or from finger writing, on phones and computers, without the internet.', 'វាយភាសាខ្មែរពីអក្សរឡាតាំង ឬពីអក្សរសរសេរដោយម្រាមដៃ លើទូរសព្ទ និងកុំព្យូទ័រ ដោយមិនបាច់មានអ៊ីនធឺណិត។'],
    price: FREE, sources: [play('com.somaraab.kkeyboard.android'), ios('kkeyboard-khmer/id6826589597')],
  },
  {
    id: 'khmer-keyboard-smart', name: 'Khmer Keyboard Smart', maker: 'Sopheak Chheng', field: 'writing', kind: 'person',
    url: 'https://apps.apple.com/us/app/khmer-keyboard-smart/id6838344032', date: '2026-11-25', event: 'app',
    what: ['An iPhone keyboard that turns the sound of a word, typed in Latin letters, into Khmer, fixes common misspellings and predicts the next word.', 'ក្ដារចុច iPhone ដែលបម្លែងសូរពាក្យវាយជាអក្សរឡាតាំងទៅជាអក្សរខ្មែរ កែកំហុសអក្ខរាវិរុទ្ធដែលជួបញឹកញាប់ និងទាយពាក្យបន្ទាប់។'], price: FREE,
  },
  {
    id: 'aksar', name: 'Aksar', maker: 'Tomnerb', field: 'writing', kind: 'company', place: PP,
    url: 'https://tomnerb.com/aksar', date: '2026-06-17', event: 'app',
    what: ['A phone keyboard that turns Khmer typed in Latin letters into Khmer script and learns the user’s words, all on the phone.', 'ក្ដារចុចទូរសព្ទដែលបម្លែងភាសាខ្មែរវាយជាអក្សរឡាតាំងទៅជាអក្សរខ្មែរ និងរៀនពាក្យរបស់អ្នកប្រើប្រាស់ ដោយដំណើរការក្នុងទូរសព្ទទាំងស្រុង។'],
    price: FREE, sources: [ios('aksar-khmer-keyboard/id6779886290')],
  },
  {
    id: 'khmer-keyboard-ai', name: 'Khmer Keyboard AI', maker: 'Titya Eng, Kode4U Tech', field: 'writing', kind: 'person',
    url: 'https://apps.apple.com/us/app/khmer-keyboard-ai/id6811892222', date: '2026-10-03', event: 'app',
    what: ['An iPhone keyboard with Latin-letter typing, word prediction and a Khmer dictionary.', 'ក្ដារចុច iPhone ដែលវាយដោយអក្សរឡាតាំងបាន ចេះទាយពាក្យ និងមានវចនានុក្រមខ្មែរ។'],
  },
  {
    id: 'keyez', name: 'KeyEZ', maker: '', field: 'writing', kind: 'person',
    url: 'https://chromewebstore.google.com/detail/keyez/bgokekhamofcknibajgkmgobndkppoaf', date: '2026-03-25', event: 'seen',
    what: ['A Chrome extension that corrects Khmer spelling and grammar while you type.', 'កម្មវិធីបន្ថែមលើ Chrome ដែលកែអក្ខរាវិរុទ្ធ និងវេយ្យាករណ៍ខ្មែរពេលអ្នកកំពុងវាយ។'],
    note: ['The Chrome Web Store showed 9 users.', 'Chrome Web Store បង្ហាញអ្នកប្រើប្រាស់ 9 នាក់។'],
  },
  {
    id: 'sorsay', name: 'Sorsay', maker: '', field: 'writing', kind: 'person',
    url: 'https://chromewebstore.google.com/detail/sorsay-type-khmer-in-lati/egbdclhaabeejpmlppkmgbpcfbapfefn', date: '2026-12', event: 'seen',
    what: ['A Chrome extension that writes Khmer script while you type in Latin letters.', 'កម្មវិធីបន្ថែមលើ Chrome ដែលសរសេរអក្សរខ្មែរ ពេលអ្នកវាយជាអក្សរឡាតាំង។'],
    note: ['The Chrome Web Store showed 18 users.', 'Chrome Web Store បង្ហាញអ្នកប្រើប្រាស់ 18 នាក់។'],
  },
  {
    id: 'typer', name: 'Typer (សរសេរ)', maker: 'Bayon Labs', field: 'writing', kind: 'code',
    url: 'https://bayonlabs.pages.dev/typer/', date: '2026-10-31', event: 'code',
    what: ['Types Khmer from Latin letters in any program on a phone or computer. An early preview.', 'វាយភាសាខ្មែរពីអក្សរឡាតាំងក្នុងកម្មវិធីណាក៏បាន លើទូរសព្ទ ឬកុំព្យូទ័រ។ ជាកំណែសាកល្បងដំបូង។'], price: FREE, sources: [git('Bayon-Labs/typer')],
  },
  {
    id: 'khmerime', name: 'KhmerIME', maker: 'darhnoel', field: 'writing', kind: 'code',
    url: 'https://github.com/darhnoel/khmerime', date: '2026-04-02', event: 'code',
    what: ['One typing engine for Khmer in Latin letters that works on computers and phones.', 'ម៉ាស៊ីនវាយអក្សរតែមួយសម្រាប់ភាសាខ្មែរជាអក្សរឡាតាំង ប្រើបានលើកុំព្យូទ័រ និងទូរសព្ទ។'], price: FREE,
  },
  {
    id: 'akkhara', name: 'Akkhara', maker: 'Ing Muyleang', field: 'writing', kind: 'code', place: PP,
    url: 'https://muyleanging.github.io/akkhara-web/', date: '2026-11-05', event: 'code',
    what: ['A keyboard that turns Latin letters into Khmer script.', 'ក្ដារចុចដែលបម្លែងអក្សរឡាតាំងទៅជាអក្សរខ្មែរ។'], price: FREE, sources: [git('MuyleangIng/akkhara-keyboard')],
  },
  {
    id: 'samdei', name: 'Samdei Type', maker: 'Samdei Labs', field: 'writing', kind: 'code',
    url: 'https://huggingface.co/samdei', date: '2026-11-18', event: 'code',
    what: ['Open models that turn chat messages in Latin letters into Khmer script, with a public test.', 'គំរូបើកចំហដែលបម្លែងសារជជែកជាអក្សរឡាតាំងទៅជាអក្សរខ្មែរ ព្រមទាំងការសាកល្បងសាធារណៈ។'], price: FREE,
  },

  // Assistants
  {
    id: 'freshai', name: 'Fresh AI', maker: 'FN Media (Fresh News), Lim Chea Vutha', field: 'assistant', kind: 'company', place: KH,
    url: 'https://freshai.com.kh', date: '2025-06-03', event: 'app',
    what: ['Answers questions in Khmer from Cambodian news, with a law chatbot, OCR, spelling and PDF tools.', 'ឆ្លើយសំណួរជាភាសាខ្មែរដោយផ្អែកលើព័ត៌មានកម្ពុជា ព្រមទាំងមានផ្នែកសួរច្បាប់ OCR អក្ខរាវិរុទ្ធ និងឧបករណ៍ PDF។'],
    claim: ['35,558 questions in the first 24 hours.', 'សំណួរ 35,558 ក្នុង 24 ម៉ោងដំបូង។'],
    sources: [['Khmer Times', 'https://www.khmertimeskh.com/501696394/cambodias-first-khmer-language-ai-news-app-logs-35000-user-queries-within-24-hours-of-launch/'], ios('fresh-ai/id6746356168'), fw('fresh-ai-puts-khmer-chat-law-q-and-a-and-ocr-in-one-app')],
  },
  {
    id: 'blizzer-chat', name: 'Blizzer Chat', maker: 'Blizzer', field: 'assistant', kind: 'company', place: PP,
    url: 'https://blizzer.chat', date: '2024-05-07', event: 'opened',
    what: ['A chat assistant built on the company’s own model, Kiri 2.0. The same company sells translation, OCR and identity checks.', 'ជំនួយការជជែកដែលប្រើគំរូ Kiri 2.0 របស់ក្រុមហ៊ុនផ្ទាល់។ ក្រុមហ៊ុនដដែលលក់សេវាបកប្រែ OCR និងការផ្ទៀងផ្ទាត់អត្តសញ្ញាណ។'],
    claim: ['97% Khmer accuracy for Kiri 2.0.', 'គំរូ Kiri 2.0 ត្រឹមត្រូវ 97% ជាភាសាខ្មែរ។'],
    note: ['The date is that of the first public test of Kiri.', 'កាលបរិច្ឆេទនេះ គឺជាថ្ងៃសាកល្បងជាសាធារណៈលើកដំបូងរបស់ Kiri។'],
    sources: [['Blizzer', 'https://www.blizzer.tech/about'], ['Blizzer, chat', 'https://www.blizzer.tech/products/generative-ai']],
  },
  {
    id: 'gatekhmer', name: 'GateKhmer.ai', maker: 'Codingate Technology', field: 'assistant', kind: 'company', place: KH,
    url: 'https://gatekhmer.ai', date: '2025-08-14', event: 'app',
    what: ['Writes business documents, plans and tasks in Khmer from ready-made templates.', 'សរសេរឯកសារអាជីវកម្ម ផែនការ និងកិច្ចការជាភាសាខ្មែរ តាមគំរូរៀបចំស្រាប់។'], sources: [ios('gatekhmer-ai/id6749560318')],
  },
  {
    id: 'wini', name: 'WiNI AI', maker: 'Royal Group Labs', field: 'assistant', kind: 'company',
    url: 'https://apps.apple.com/kh/app/wini-ai-khmer-ai-assistant/id6761365797', date: '2026-04-09', event: 'app',
    what: ['A Khmer assistant that answers questions, writes texts and summarises documents.', 'ជំនួយការភាសាខ្មែរដែលឆ្លើយសំណួរ សរសេរអត្ថបទ និងសង្ខេបឯកសារ។'],
    note: ['Google Play showed more than 500 downloads.', 'Google Play បង្ហាញការទាញយកជាង 500 ដង។'],
  },
  {
    id: 'sorya', name: 'Sorya AI', maker: 'SKAI, Kevin Sabbe', field: 'assistant', kind: 'company', place: KH,
    url: 'https://waitlist.sorya-ai.com',
    what: ['A planned Khmer assistant that chooses its words by the rank, sex and family role of the person addressed, and keeps the layout of scanned pages.', 'ជំនួយការភាសាខ្មែរដែលកំពុងរៀបចំ ចេះជ្រើសពាក្យតាមឋានៈ ភេទ និងតួនាទីក្នុងគ្រួសាររបស់អ្នកដែលយើងនិយាយទៅកាន់ និងរក្សាប្លង់ទំព័រស្កេន។'],
    note: ['Not released: on 31 December the site still offered a waiting list.', 'មិនទាន់ចេញជាសាធារណៈទេ៖ នៅថ្ងៃទី 31 ខែធ្នូ គេហទំព័រនៅតែមានបញ្ជីរង់ចាំ។'],
    sources: [['Ergomania', 'https://ergomania.eu/cambodia-fintech-leapfrogging-digital-banking-ai/']],
  },
  {
    id: 'phollet', name: 'Phollet AI', maker: 'Phaly Phollet', field: 'assistant', kind: 'person',
    url: 'https://www.khmerai.store', date: '2026-11-25', event: 'app',
    what: ['Answers spoken or typed Khmer, writes captions, and replies to a shop’s customers in Messenger.', 'ឆ្លើយតបភាសាខ្មែរដែលនិយាយ ឬវាយ សរសេរចំណងជើងប្រកាស និងតបអតិថិជនរបស់ហាងក្នុង Messenger។'],
    price: ['From $5.99 a month', 'ចាប់ពី $5.99 ក្នុងមួយខែ'], sources: [ios('phollet-ai-khmer-chatagent/id6812659396')],
  },
  {
    id: 'angkorai', name: 'AngkorAI', maker: '', field: 'assistant', kind: 'company',
    url: 'https://www.angkorai.ai',
    what: ['A chat assistant in Khmer and English that also makes pictures.', 'ជំនួយការជជែកជាភាសាខ្មែរ និងអង់គ្លេស ដែលបង្កើតរូបភាពបានដែរ។'],
    price: ['100 free messages a day, then $4.99 a month', 'ឥតគិតថ្លៃ 100 សារក្នុងមួយថ្ងៃ បន្ទាប់មក $4.99 ក្នុងមួយខែ'],
    note: ['Not the same as Angkor Intelligence.', 'មិនមែន Angkor Intelligence ទេ។'],
  },
  {
    id: 'citta', name: 'Citta NPC (ចិត្ត)', maker: 'Ing Muyleang', field: 'assistant', kind: 'code', place: PP,
    url: 'https://github.com/MuyleangIng/Citta-NPC-Khmer', date: '2026-12-11', event: 'code',
    what: ['Lets the characters of a game talk in Khmer, on the player’s own device.', 'ឱ្យតួអង្គក្នុងហ្គេមនិយាយភាសាខ្មែរ លើឧបករណ៍របស់អ្នកលេងផ្ទាល់។'],
    price: FREE, sources: [['Hugging Face', 'https://huggingface.co/muyleanging/Citta-NPC-Khmer']],
  },
  {
    id: 'iany', name: 'iAny', maker: 'E-KHMER Technology, Sengtha Chay', field: 'assistant', kind: 'company', place: KH,
    url: 'https://iany.app', date: '2026-07-18', event: 'opened',
    what: ['Answers questions about your own documents in Khmer and English without the internet, and has Khmer speech, OCR and Braille tools. The code is open.', 'ឆ្លើយសំណួរអំពីឯកសាររបស់អ្នកជាភាសាខ្មែរ និងអង់គ្លេស ដោយគ្មានអ៊ីនធឺណិត ហើយមានឧបករណ៍សំឡេង OCR និងអក្សរប្រ៊ែលខ្មែរ។ កូដបើកចំហ។'],
    price: FREE, sources: [git('sengtha/iAny'), fw('find-khmer-notes-with-iany')],
  },
  {
    id: 'imsela', name: 'imsela', maker: 'Lon Sela', field: 'assistant', kind: 'person', place: KH,
    url: 'https://imsela.com', date: '2026-02', event: 'opened',
    what: ['A website and Telegram bot with chat, homework help, translation, Khmer voices and OCR.', 'វេបសាយ និង Telegram bot ដែលមានការជជែក ជំនួយលំហាត់ ការបកប្រែ សំឡេងខ្មែរ និង OCR។'], price: FREE,
    sources: [tc('imsela-web-founder-'), fw('young-cambodian-builds-20-free-ai-tools-on-web-and-telegram')],
  },
  {
    id: 'nite', name: 'NITE AI', maker: 'Radiuz Studio', field: 'assistant', kind: 'company',
    url: 'https://niteai.org', date: '2026-06-05', event: 'app',
    what: ['Answers questions about Cambodian law in Khmer, Chinese, Japanese and Korean, with the articles it used.', 'ឆ្លើយសំណួរអំពីច្បាប់កម្ពុជាជាភាសាខ្មែរ ចិន ជប៉ុន និងកូរ៉េ ព្រមទាំងមាត្រាដែលបានប្រើ។'], sources: [play('org.niteai.nite_ai')],
  },

  // Shops and work
  {
    id: 'tobsar', name: 'TobSar', maker: 'Chettra Nang', field: 'work', kind: 'company', place: PP,
    url: 'https://www.tobsar.com', date: '2026-09-11', event: 'app',
    what: ['Answers a shop’s customers in Khmer on Messenger, Telegram and Instagram, and takes orders.', 'តបអតិថិជនរបស់ហាងជាភាសាខ្មែរលើ Messenger, Telegram និង Instagram ហើយទទួលការបញ្ជាទិញ។'],
    price: ['From $30 a month', 'ចាប់ពី $30 ក្នុងមួយខែ'],
    claim: ['40+ merchants, who receive 5,000+ messages a day.', 'អ្នកលក់ 40+ ដែលទទួលសារ 5,000+ ក្នុងមួយថ្ងៃ។'],
    sources: [['Khmer Times', 'https://www.khmertimeskh.com/502067153/techo-startup-center-awards-80-million-riel-to-four-ri6-programme-startups/'], fw('tobsar-ai-replies-to-facebook-and-telegram-shop-buyers')],
  },
  {
    id: 'adsbox', name: 'ADS BOX', maker: '', field: 'work', kind: 'company', place: KH,
    url: 'https://adsbox.biz',
    what: ['Finds orders, phone numbers and addresses in the Khmer comments of a Facebook Live sale.', 'រកការបញ្ជាទិញ លេខទូរសព្ទ និងអាសយដ្ឋាន ក្នុងមតិជាភាសាខ្មែរនៃការលក់តាម Facebook Live។'],
    price: ['Free plan, then $25 a month for each page', 'មានគម្រោងឥតគិតថ្លៃ បន្ទាប់មក $25 ក្នុងមួយខែសម្រាប់ផេកនីមួយៗ'],
    claim: ['About 95% accuracy and 500+ sellers.', 'ត្រឹមត្រូវប្រហែល 95% និងអ្នកលក់ 500+ នាក់។'], sources: [fw('ads-box-picks-orders-out-of-khmer-facebook-live-comments')],
  },
  {
    id: 'reaksa', name: 'Reaksa', maker: 'Tomnerb', field: 'work', kind: 'company', place: PP,
    url: 'https://tomnerb.com/reaksa',
    what: ['Turns a screenshot of a chat with a buyer into an order, a stock change and a KHQR payment code.', 'បម្លែងរូបថតអេក្រង់នៃការជជែកជាមួយអ្នកទិញ ទៅជាការបញ្ជាទិញ ការកែស្តុក និងកូដបង់ប្រាក់ KHQR។'],
    price: ['Free plan, then from $3 a month', 'មានគម្រោងឥតគិតថ្លៃ បន្ទាប់មកចាប់ពី $3 ក្នុងមួយខែ'], sources: [fw('reaksa-turns-chat-screenshots-into-orders-stock-and-khqr')],
  },
  {
    id: 'chhlatbot', name: 'ChhlatBot', maker: '', field: 'work', kind: 'company',
    url: 'https://www.chhlatbot.com',
    what: ['Replies to text and voice messages on social media in Khmer and other languages.', 'តបសារជាអក្សរ និងសំឡេងលើបណ្ដាញសង្គម ជាភាសាខ្មែរ និងភាសាផ្សេងៗ។'],
    price: ['1 free month, then from $8.99', 'ឥតគិតថ្លៃ 1 ខែ បន្ទាប់មកចាប់ពី $8.99'],
  },
  {
    id: 'pintel', name: 'Pintel', maker: 'Pintel', field: 'work', kind: 'company', place: PP,
    url: 'https://pintel.biz/ai',
    what: ['A shop system that reads supplier bills from a photo and answers questions about sales in Khmer.', 'ប្រព័ន្ធគ្រប់គ្រងហាងដែលអានវិក្កយបត្រពីរូបថត និងឆ្លើយសំណួរអំពីការលក់ជាភាសាខ្មែរ។'],
    price: ['Free until 31 December 2026, then $20 a month', 'ឥតគិតថ្លៃរហូតដល់ថ្ងៃទី 31 ខែធ្នូ ឆ្នាំ 2026 បន្ទាប់មក $20 ក្នុងមួយខែ'], sources: [fw('phnom-penh-shop-app-pintel-reads-supplier-bills-from-a-photo-and-answers-sales-questions-in-khmer')],
  },
  {
    id: 'roluun', name: 'ROLUUN', maker: 'Ratana Theam', field: 'work', kind: 'person',
    url: 'https://apps.apple.com/us/app/roluun/id6779475467', date: '2026-09-08', event: 'app',
    what: ['A shop app in Khmer and English whose AI fills in customers, expenses and products from photos and screenshots.', 'កម្មវិធីគ្រប់គ្រងហាងជាភាសាខ្មែរ និងអង់គ្លេស ដែល AI បំពេញព័ត៌មានអតិថិជន ចំណាយ និងទំនិញពីរូបថត និងរូបអេក្រង់។'],
  },
  {
    id: 'findmoy', name: 'FindMoy', maker: 'Rin Layheang', field: 'work', kind: 'person', place: KH,
    url: 'https://rinlayheang.me/project/findmoy', date: '2026-10', event: 'seen',
    what: ['Flags scams and abuse in Facebook comments, in Khmer script or Latin letters, and leaves the decision to a person. By a CADT student, in early access.', 'សម្គាល់ការបោកប្រាស់ និងពាក្យជេរប្រមាថក្នុងមតិ Facebook ទាំងជាអក្សរខ្មែរ ឬឡាតាំង ហើយទុកការសម្រេចចិត្តឱ្យមនុស្ស។ បង្កើតដោយនិស្សិត CADT ហើយនៅដំណាក់កាលសាកល្បង។'],
    sources: [fw('findmoy-flags-scam-comments-on-khmer-facebook-shop-pages')],
  },
  {
    id: 'qlinicos', name: 'QlinicOS', maker: 'Ansuman Das', field: 'work', kind: 'company', place: PP,
    url: 'https://qlinicos.com',
    what: ['Clinic and hospital software with registration in Khmer. Its AI drafts clinical notes, which a doctor checks and approves.', 'កម្មវិធីសម្រាប់គ្លីនិក និងមន្ទីរពេទ្យ ដែលចុះឈ្មោះអ្នកជំងឺជាភាសាខ្មែរ។ AI ព្រាងកំណត់ត្រាព្យាបាល រួចវេជ្ជបណ្ឌិតពិនិត្យ និងយល់ព្រម។'],
    claim: ['Used by more than 7 health facilities.', 'មានមូលដ្ឋានសុខាភិបាលជាង 7 កំពុងប្រើ។'],
    sources: [['Cambodia Investment Review', 'https://cambodiainvestmentreview.com/2026/11/17/qlinicos-brings-smarter-connected-healthcare-to-cambodia-with-khmer-language-technology-and-ai/']],
  },

  // Learning
  {
    id: 'sparkbuild', name: 'English for Khmer', maker: 'Thy Madona, Thy Namoral', field: 'learning', kind: 'company', place: KH,
    url: 'https://www.khmertimeskh.com/502071384/cambodian-duo-wins-ai-competition-with-telegram-based-english-learning-app/', date: '2026-12-10', event: 'seen',
    what: ['Short English lessons inside Telegram, with sound and Khmer translations.', 'មេរៀនភាសាអង់គ្លេសខ្លីៗក្នុង Telegram មានសំឡេង និងការបកប្រែជាភាសាខ្មែរ។'],
    note: ['Winner of the AI in Motion contest.', 'អ្នកឈ្នះការប្រកួត AI in Motion។'],
    sources: [['Kiripost', 'https://kiripost.com/stories/three-homegrown-ai-startups-win-top-spots-in-digital-solutions-contest']],
  },
  {
    id: 'penpal', name: 'Khmer PenPal', maker: 'Dona Valy, ViLa Lab', field: 'learning', kind: 'company', place: PP,
    url: 'https://khmerpenpal.com', date: '2026-06-03', event: 'app',
    what: ['Teaches children and other beginners to write Khmer letters, with feedback from AI on what they write. It has maths games too.', 'បង្រៀនកុមារ និងអ្នកទើបចាប់ផ្ដើមរៀនឱ្យសរសេរអក្សរខ្មែរ ដោយមាន AI ផ្ដល់មតិលើអក្សរដែលពួកគេសរសេរ។ វាក៏មានល្បែងគណិតវិទ្យាដែរ។'],
    price: ['Free, with in-app purchases from $2.99 to $19.99', 'ឥតគិតថ្លៃ ដោយមានការទិញក្នុងកម្មវិធីពី $2.99 ដល់ $19.99'],
    note: ['From a research lab at the Institute of Technology of Cambodia. The iPhone version came out on 8 July 2026.', 'មកពីមន្ទីរពិសោធន៍ស្រាវជ្រាវមួយនៅវិទ្យាស្ថានបច្ចេកវិទ្យាកម្ពុជា។ កំណែសម្រាប់ iPhone ចេញនៅថ្ងៃទី 8 ខែកក្កដា ឆ្នាំ 2026។'],
    sources: [play('app.khmerpenpal.mobilepenpal'), ios('khmer-penpal/id6783854806'), ['ITC', 'https://itc.edu.kh/computer-vision-and-nlp-lab-vila-lab/'], ['CADT', 'https://t.me/cadt_official/2252']],
  },
  {
    id: 'mathvision', name: 'Math Vision', maker: 'Hong Sovannarith', field: 'learning', kind: 'person', place: ['India', 'ឥណ្ឌា'],
    url: 'https://math-vision.com', date: '2026-08-06', event: 'seen',
    what: ['Solves a photographed maths problem step by step in Khmer.', 'ដោះស្រាយលំហាត់គណិតវិទ្យាពីរូបថត ដោយពន្យល់ម្ដងមួយជំហានៗជាភាសាខ្មែរ។'],
    price: FREE, claim: ['85 to 95% correct on the Cambodian curriculum.', 'ត្រឹមត្រូវពី 85 ទៅ 95% តាមកម្មវិធីសិក្សាកម្ពុជា។'],
    note: ['Built with a team of students.', 'បង្កើតជាមួយក្រុមនិស្សិត។'],
    sources: [['AMS', 'https://ams.com.kh/news/education/cambodian-students-create-ai-math-vision-to-solve-math-exercises-in-khmer'], tc('the-founder-of-math-vision-')],
  },
  {
    id: 'duraseksa', name: 'Duraseksa Bot', maker: '', field: 'learning', kind: 'company',
    url: 'https://t.me/DuraseksaBot', date: '2026-05-27', event: 'seen',
    what: ['A Telegram bot that solves school exercises step by step in Khmer.', 'Telegram bot ដែលដោះស្រាយលំហាត់សាលាម្ដងមួយជំហានៗជាភាសាខ្មែរ។'], price: FREE,
    sources: [tc('duraseksa-bot'), fw('duraseksa-telegram-bot-solves-homework-step-by-step-in-khmer')],
  },
  {
    id: 'seksaahub', name: 'SEKSAAHUB', maker: 'Seksaa Tech', field: 'learning', kind: 'company', place: PP,
    url: 'https://seksaahub.com/lms-cambodia',
    what: ['Runs a school’s courses. Its AI writes quizzes, marks work and tutors students in Khmer.', 'គ្រប់គ្រងវគ្គសិក្សារបស់សាលា។ AI របស់វាបង្កើតកម្រងសំណួរ ដាក់ពិន្ទុ និងបង្រៀនបន្ថែមជាភាសាខ្មែរ។'],
    claim: ['In daily use at its own academy, with 200+ students.', 'ប្រើប្រាស់រាល់ថ្ងៃនៅសាលារបស់ខ្លួន ដែលមានសិស្ស 200+ នាក់។'],
  },
  {
    id: 'camemis', name: 'CAMEMIS', maker: 'CAMIS Solutions', field: 'learning', kind: 'company',
    url: 'https://apps.apple.com/us/app/student-app-camemis/id6843624611', date: '2016-10-31', event: 'app',
    what: ['Runs a school’s timetable, marks and homework. The AI in its new student app translates and explains step by step in Khmer or English.', 'គ្រប់គ្រងកាលវិភាគ ពិន្ទុ និងកិច្ចការផ្ទះរបស់សាលា។ AI ក្នុងកម្មវិធីថ្មីសម្រាប់សិស្សបកប្រែ និងពន្យល់ម្ដងមួយជំហានៗជាភាសាខ្មែរ ឬអង់គ្លេស។'],
    note: ['The new student app came out on 15 December 2026.', 'កម្មវិធីថ្មីសម្រាប់សិស្សចេញនៅថ្ងៃទី 15 ខែធ្នូ ឆ្នាំ 2026។'],
    sources: [ios('camemis-campus/id1168519434')],
  },
  {
    id: 'reankhmer', name: 'ReanKhmer', maker: 'Chea Chankrisna', field: 'learning', kind: 'person', place: ['United States', 'សហរដ្ឋអាមេរិក'],
    url: 'https://reankhmer.org', date: '2026-02-28', event: 'opened',
    what: ['Teaches children of Khmer families abroad to speak, read and write Khmer, with AI pronunciation coaching.', 'បង្រៀនកូនចៅគ្រួសារខ្មែរនៅបរទេសឱ្យចេះនិយាយ អាន និងសរសេរភាសាខ្មែរ ដោយមាន AI ជួយកែការបញ្ចេញសំឡេង។'],
    sources: [tc('chea-chankrisna-founder-reankhmer-app'), fw('cambodian-engineer-builds-reankhmer-with-ai-coding-agents')],
  },
  {
    id: 'khmenglish', name: 'Khmenglish', maker: 'Sonux, Inc.', field: 'learning', kind: 'company',
    url: 'https://apps.apple.com/us/app/khmenglish-learn-english/id6819848019', date: '2026-10-30', event: 'app',
    what: ['Teaches English, Chinese and French with every explanation in Khmer. An AI coach explains mistakes.', 'បង្រៀនភាសាអង់គ្លេស ចិន និងបារាំង ដោយពន្យល់ជាភាសាខ្មែរទាំងអស់។ គ្រូជំនួយ AI ពន្យល់កំហុស។'],
  },
  {
    id: 'khmer-french', name: 'Khmer French Translator', maker: 'Titya Eng, Kode4U Tech', field: 'learning', kind: 'person',
    url: 'https://play.google.com/store/apps/details?id=com.kode4u.khfrtran', date: '2018-03-07', event: 'app',
    what: ['Translates between Khmer and French, and teaches French. An AI tutor explains words and grammar in Khmer.', 'បកប្រែរវាងភាសាខ្មែរ និងបារាំង ព្រមទាំងបង្រៀនភាសាបារាំង។ គ្រូជំនួយ AI ពន្យល់ពាក្យ និងវេយ្យាករណ៍ជាភាសាខ្មែរ។'],
    price: ['Free, with ads', 'ឥតគិតថ្លៃ មានពាណិជ្ជកម្ម'], note: ['The iPhone version came out on 3 December 2026.', 'កំណែសម្រាប់ iPhone ចេញនៅថ្ងៃទី 3 ខែធ្នូ ឆ្នាំ 2026។'],
    sources: [ios('khmer-french-translator/id6836636966')],
  },
  {
    id: 'technoract', name: 'Technoract', maker: 'Vey Sreypich', field: 'learning', kind: 'person',
    url: 'https://forwhatai.com/use-case/technoract-khmer-english-chatbot-answers-itc-admission-questions', date: '2026-06-06', event: 'seen',
    what: ['A chatbot that answers school leavers’ questions about studying at the Institute of Technology of Cambodia.', 'កម្មវិធីជជែកដែលឆ្លើយសំណួររបស់សិស្សអំពីការចូលរៀននៅវិទ្យាស្ថានបច្ចេកវិទ្យាកម្ពុជា។'],
    claim: ['Used by more than 400 students.', 'មានសិស្សជាង 400 នាក់បានប្រើ។'],
  },
  {
    id: 'bacii', name: 'BacII-Math-AI', maker: 'Daro C. Hen', field: 'learning', kind: 'code',
    url: 'https://github.com/Chandaro/BacII-Math-AI', date: '2026-11-09', event: 'code',
    what: ['An open model for the mathematics of the grade 12 exam, with 108,000 worked solutions in Khmer.', 'គំរូបើកចំហសម្រាប់គណិតវិទ្យាប្រឡងថ្នាក់ទី 12 ព្រមទាំងដំណោះស្រាយ 108,000 ជាភាសាខ្មែរ។'], price: FREE,
  },
  {
    id: 'konkmeng', name: 'KONKMENG', maker: 'phesophy2', field: 'learning', kind: 'code',
    url: 'https://www.konkmeng-ai.fun/', date: '2026-03-18', event: 'code',
    what: ['Explains program code line by line in Khmer or English.', 'ពន្យល់កូដកម្មវិធីម្ដងមួយបន្ទាត់ៗជាភាសាខ្មែរ ឬអង់គ្លេស។'], sources: [git('phesophy2/KONKMENG-FULLSTACK-APPLICATION')],
  },

  // Online safety
  {
    id: 'broryat', name: 'Broryat', maker: 'Sovanpanha Chheang', field: 'safety', kind: 'person', place: PP,
    url: 'https://www.broryat.tech', date: '2026-07-10', event: 'code',
    what: ['A Telegram bot by a CADT student that checks messages, links and files for scams, and answers in Khmer and English.', 'Telegram bot បង្កើតដោយនិស្សិត CADT ដែលពិនិត្យសារ តំណ និងឯកសារ រកការបោកប្រាស់ ហើយឆ្លើយជាភាសាខ្មែរ និងអង់គ្លេស។'],
    sources: [git('COPPSARY/broryat-bot'), fw('free-khmer-made-telegram-bot-checks-suspicious-links-files-and-messages-for-scams')],
  },
  {
    id: 'checksen', name: 'CheckSen', maker: 'Tang Heng', field: 'safety', kind: 'code', place: KH,
    url: 'https://checksen.horizxon.tech/', date: '2026-09-28', event: 'code',
    what: ['A Telegram bot that checks messages, links, KHQR codes and files, and explains in Khmer why one looks like a scam.', 'Telegram bot ដែលពិនិត្យសារ តំណ កូដ KHQR និងឯកសារ ហើយពន្យល់ជាភាសាខ្មែរថាហេតុអ្វីមើលទៅដូចការបោកប្រាស់។'], price: FREE, sources: [git('tangheng05/checksen')],
  },
];
