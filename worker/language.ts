import type { Lang } from '../shared/languages.ts'

// Sarvam's name for each language, and the voice that speaks it.
export const spoken = {
  hi: { code: 'hi-IN', speaker: 'aparna_hi_customer' },
  bn: { code: 'bn-IN', speaker: 'roopa_bn_conversational' },
  ta: { code: 'ta-IN', speaker: 'nila_ta_customer' },
  te: { code: 'te-IN', speaker: 'bindu_te_customer' },
  kn: { code: 'kn-IN', speaker: 'sahana_kn_customer' },
  ml: { code: 'ml-IN', speaker: 'sreejith_ml_customer' },
  gu: { code: 'gu-IN', speaker: 'pooja_gu_customer' },
  pa: { code: 'pa-IN', speaker: 'anand_pa_customer' },
  od: { code: 'od-IN', speaker: 'ipsita_or_customer' },
} as const satisfies Record<Lang, { code: string; speaker: string }>

type Texts = {
  notHeard: string
  notJudged: string
  notMarathi: string
  plainPass: string
  plainRetry: string
  offTopic: string
  respect: string
  softNo: string
}

// The words inside «» are the Marathi to say, so they stay Marathi in every language.
export const texts: Record<Lang, Texts> = {
  hi: {
    notHeard: 'आवाज़ साफ़ नहीं आई। फिर से बोलिए।',
    notJudged: 'अभी जाँच नहीं हो पाई। ऐसे कहकर देखिए।',
    notMarathi: 'यह मराठी नहीं है। मराठी में बोलिए।',
    plainPass: 'आपका जवाब सही है।',
    plainRetry: 'एक बार फिर कोशिश कीजिए।',
    offTopic: 'यह जवाब यात्री की बात से मेल नहीं खाता।',
    respect: 'सवारी से आदर से बोलें: «{familiar}» की जगह «{polite}» कहें।',
    softNo: 'मना करते समय «माफ करा» भी कहें, तो अच्छा लगेगा।',
  },
  bn: {
    notHeard: 'আওয়াজ পরিষ্কার আসেনি। আবার বলুন।',
    notJudged: 'এখন যাচাই করা গেল না। এভাবে বলে দেখুন।',
    notMarathi: 'এটা মারাঠি নয়। মারাঠিতে বলুন।',
    plainPass: 'আপনার উত্তর ঠিক আছে।',
    plainRetry: 'আরেকবার চেষ্টা করুন।',
    offTopic: 'এই উত্তরটা যাত্রীর কথার সঙ্গে মেলে না।',
    respect: 'যাত্রীর সঙ্গে সম্মান দিয়ে কথা বলুন: «{familiar}» না বলে «{polite}» বলুন।',
    softNo: 'না বলার সময় «माफ करा» কথাটাও বলুন, শুনতে ভালো লাগবে।',
  },
  ta: {
    notHeard: 'குரல் தெளிவாகக் கேட்கவில்லை. மறுபடியும் சொல்லுங்கள்.',
    notJudged: 'இப்போது சரிபார்க்க முடியவில்லை. இப்படிச் சொல்லிப் பாருங்கள்.',
    notMarathi: 'இது மராத்தி இல்லை. மராத்தியில் சொல்லுங்கள்.',
    plainPass: 'உங்கள் பதில் சரி.',
    plainRetry: 'இன்னொரு முறை முயற்சி செய்யுங்கள்.',
    offTopic: 'இந்தப் பதில் பயணி சொன்னதோடு பொருந்தவில்லை.',
    respect: 'பயணியிடம் மரியாதையாகப் பேசுங்கள்: «{familiar}» என்பதற்குப் பதிலாக «{polite}» என்று சொல்லுங்கள்.',
    softNo: 'மறுக்கும்போது «माफ करा» என்றும் சொல்லுங்கள், நன்றாக இருக்கும்.',
  },
  te: {
    notHeard: 'మీ మాట స్పష్టంగా వినిపించలేదు. మళ్ళీ చెప్పండి.',
    notJudged: 'ఇప్పుడు సరిచూడలేకపోయాం. ఇలా చెప్పి చూడండి.',
    notMarathi: 'ఇది మరాఠీ కాదు. మరాఠీలో చెప్పండి.',
    plainPass: 'మీ జవాబు సరైనది.',
    plainRetry: 'మరోసారి ప్రయత్నించండి.',
    offTopic: 'ఈ జవాబు ప్రయాణికుల మాటకు సరిపోలేదు.',
    respect: 'ప్రయాణికులతో మర్యాదగా మాట్లాడండి: «{familiar}» బదులు «{polite}» అనండి.',
    softNo: 'కుదరదని చెప్పేటప్పుడు «माफ करा» అని కూడా అనండి, బాగుంటుంది.',
  },
  kn: {
    notHeard: 'ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಹೇಳಿ.',
    notJudged: 'ಈಗ ಪರಿಶೀಲಿಸಲು ಆಗಲಿಲ್ಲ. ಹೀಗೆ ಹೇಳಿ ನೋಡಿ.',
    notMarathi: 'ಇದು ಮರಾಠಿ ಅಲ್ಲ. ಮರಾಠಿಯಲ್ಲಿ ಹೇಳಿ.',
    plainPass: 'ನಿಮ್ಮ ಉತ್ತರ ಸರಿಯಾಗಿದೆ.',
    plainRetry: 'ಇನ್ನೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.',
    offTopic: 'ಈ ಉತ್ತರ ಪ್ರಯಾಣಿಕರ ಮಾತಿಗೆ ಹೊಂದುತ್ತಿಲ್ಲ.',
    respect: 'ಪ್ರಯಾಣಿಕರ ಜೊತೆ ಗೌರವದಿಂದ ಮಾತನಾಡಿ: «{familiar}» ಬದಲು «{polite}» ಎಂದು ಹೇಳಿ.',
    softNo: 'ಆಗಲ್ಲ ಎನ್ನುವಾಗ «माफ करा» ಎಂದೂ ಹೇಳಿ, ಚೆನ್ನಾಗಿರುತ್ತದೆ.',
  },
  ml: {
    notHeard: 'ശബ്ദം വ്യക്തമായി കേട്ടില്ല. വീണ്ടും പറയൂ.',
    notJudged: 'ഇപ്പോൾ പരിശോധിക്കാൻ കഴിഞ്ഞില്ല. ഇങ്ങനെ പറഞ്ഞുനോക്കൂ.',
    notMarathi: 'ഇത് മറാഠിയല്ല. മറാഠിയിൽ പറയൂ.',
    plainPass: 'നിങ്ങളുടെ ഉത്തരം ശരിയാണ്.',
    plainRetry: 'ഒന്നുകൂടി ശ്രമിക്കൂ.',
    offTopic: 'ഈ ഉത്തരം യാത്രക്കാർ പറഞ്ഞതുമായി ചേരുന്നില്ല.',
    respect: 'യാത്രക്കാരോട് ബഹുമാനത്തോടെ സംസാരിക്കൂ: «{familiar}» എന്നതിന് പകരം «{polite}» എന്ന് പറയൂ.',
    softNo: 'പറ്റില്ലെന്ന് പറയുമ്പോൾ «माफ करा» എന്നുകൂടി പറയൂ, അത് നന്നായിരിക്കും.',
  },
  gu: {
    notHeard: 'અવાજ ચોખ્ખો ન આવ્યો. ફરીથી બોલો.',
    notJudged: 'હમણાં તપાસ ન થઈ શકી. આમ કહી જુઓ.',
    notMarathi: 'આ મરાઠી નથી. મરાઠીમાં બોલો.',
    plainPass: 'તમારો જવાબ સાચો છે.',
    plainRetry: 'ફરી એક વાર પ્રયત્ન કરો.',
    offTopic: 'આ જવાબ મુસાફરની વાત સાથે મેળ ખાતો નથી.',
    respect: 'મુસાફર સાથે માનથી બોલો: «{familiar}» ને બદલે «{polite}» કહો.',
    softNo: 'ના પાડતી વખતે «माफ करा» પણ કહો, તો સારું લાગશે.',
  },
  pa: {
    notHeard: 'ਆਵਾਜ਼ ਸਾਫ਼ ਨਹੀਂ ਆਈ। ਫਿਰ ਤੋਂ ਬੋਲੋ।',
    notJudged: 'ਹੁਣੇ ਜਾਂਚ ਨਹੀਂ ਹੋ ਸਕੀ। ਇਸ ਤਰ੍ਹਾਂ ਕਹਿ ਕੇ ਦੇਖੋ।',
    notMarathi: 'ਇਹ ਮਰਾਠੀ ਨਹੀਂ ਹੈ। ਮਰਾਠੀ ਵਿੱਚ ਬੋਲੋ।',
    plainPass: 'ਤੁਹਾਡਾ ਜਵਾਬ ਸਹੀ ਹੈ।',
    plainRetry: 'ਇੱਕ ਵਾਰ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
    offTopic: 'ਇਹ ਜਵਾਬ ਸਵਾਰੀ ਦੀ ਗੱਲ ਨਾਲ ਮੇਲ ਨਹੀਂ ਖਾਂਦਾ।',
    respect: 'ਸਵਾਰੀ ਨਾਲ ਆਦਰ ਨਾਲ ਬੋਲੋ: «{familiar}» ਦੀ ਥਾਂ «{polite}» ਕਹੋ।',
    softNo: 'ਮਨ੍ਹਾ ਕਰਦੇ ਸਮੇਂ «माफ करा» ਵੀ ਕਹੋ, ਤਾਂ ਚੰਗਾ ਲੱਗੇਗਾ।',
  },
  od: {
    notHeard: 'ସ୍ୱର ସ୍ପଷ୍ଟ ଶୁଭିଲା ନାହିଁ। ଆଉ ଥରେ କୁହନ୍ତୁ।',
    notJudged: 'ଏବେ ଯାଞ୍ଚ ହୋଇପାରିଲା ନାହିଁ। ଏମିତି କହି ଦେଖନ୍ତୁ।',
    notMarathi: 'ଏହା ମରାଠୀ ନୁହେଁ। ମରାଠୀରେ କୁହନ୍ତୁ।',
    plainPass: 'ଆପଣଙ୍କ ଉତ୍ତର ଠିକ୍ ଅଛି।',
    plainRetry: 'ଆଉ ଥରେ ଚେଷ୍ଟା କରନ୍ତୁ।',
    offTopic: 'ଏହି ଉତ୍ତର ଯାତ୍ରୀଙ୍କ କଥା ସହ ମେଳ ଖାଉନାହିଁ।',
    respect: 'ଯାତ୍ରୀଙ୍କ ସହ ସମ୍ମାନର ସହ କଥା ହୁଅନ୍ତୁ: «{familiar}» ବଦଳରେ «{polite}» କୁହନ୍ତୁ।',
    softNo: 'ମନା କଲାବେଳେ «माफ करा» ବି କୁହନ୍ତୁ, ଭଲ ଲାଗିବ।',
  },
}
