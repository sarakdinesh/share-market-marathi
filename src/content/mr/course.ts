/**
 * 30 दिवसांचा अभ्यासक्रम: रोज साधारण 15 मिनिटे. एक धडा, एक सराव आणि एक छोटे काम.
 * hrefs point to screens inside the app.
 */
export interface CourseStep {
  label: string;
  href: string;
}

export interface CourseDay {
  day: number;
  title: string;
  learn: CourseStep;
  practice: CourseStep;
  task: string;
}

const L = (id: string, label: string): CourseStep => ({ label, href: `#/learn/${id}` });
const C = (step: number, label: string): CourseStep => ({ label, href: `#/candles?step=${step}` });
const QUIZ: CourseStep = { label: '"हा कोणता पॅटर्न?" क्विझ: 5 प्रश्न', href: '#/quiz' };
const DRILL: CourseStep = { label: 'चार्ट सराव: 5 निर्णय', href: '#/drill' };

export const courseMr: CourseDay[] = [
  // आठवडा 1: पाया
  { day: 1, title: 'शेअर बाजार म्हणजे काय', learn: L('b1-market', 'शेअर बाजार म्हणजे काय?'), practice: { label: 'शब्दकोशात 5 शब्द वाचा', href: '#/glossary' }, task: 'तुमचे भांडवल आणि एका व्यवहारातील धोका (1%) सेटिंग्जमध्ये भरा.' },
  { day: 2, title: 'Candle कशी वाचायची', learn: L('b2-candles', 'Candlestick कसा वाचायचा'), practice: C(0, 'Candle शाळा: मूलभूत 7 नियम'), task: 'आज NIFTY ची Candle हिरवी की लाल होती, आणि Wick कुठे लांब होती, ते एका ओळीत लिहा.' },
  { day: 3, title: 'एका Candle चे पॅटर्न', learn: L('b2b-patterns1', 'एका Candle चे पॅटर्न'), practice: C(1, 'Candle शाळा: Marubozu, Doji, Spinning Top'), task: '"शेअर शोधा" मध्ये 3 शेअर्स उघडा आणि त्यांच्या शेवटच्या Candles मधील पॅटर्न पाहा.' },
  { day: 4, title: 'Hammer आणि Shooting Star', learn: C(4, 'Candle शाळा: Hammer, Hanging Man, Inverted Hammer, Shooting Star'), practice: QUIZ, task: 'Hammer आणि Hanging Man मधला फरक एका वाक्यात स्वतःच्या शब्दांत लिहा.' },
  { day: 5, title: 'Support आणि Resistance', learn: L('b3-sr', 'Support आणि Resistance'), practice: { label: 'शेअर शोधा: 3 शेअर्सचे Support/Resistance पाहा', href: '#/search' }, task: 'एका शेअरचा जवळचा Support आणि Resistance लिहा, आणि भाव त्यांच्या मध्ये कुठे आहे ते पाहा.' },
  { day: 6, title: 'Entry, Stop Loss, Target', learn: L('b4-risk', 'Entry, Stop Loss आणि Target'), practice: { label: 'किती शेअर्स घ्यायचे? कॅल्क्युलेटर', href: '#/size' }, task: 'Entry ₹500, Stop Loss ₹490 असेल तर तुमच्या भांडवलावर किती शेअर्स घ्यायचे ते काढा.' },
  { day: 7, title: 'आठवड्याचा आढावा', learn: C(0, 'Candle शाळा: मूलभूत नियम पुन्हा'), practice: QUIZ, task: 'या आठवड्यात शिकलेल्या 3 गोष्टी लिहा. क्विझमध्ये 5 पैकी किमान 3 बरोबर आणा.' },
  // आठवडा 2: पॅटर्न आणि Trend
  { day: 8, title: 'दोन Candles चे पॅटर्न', learn: L('i0a-patterns2', 'दोन Candles चे पॅटर्न'), practice: C(8, 'Candle शाळा: Bullish आणि Bearish Engulfing'), task: 'Engulfing चे खरे उदाहरण Candle शाळेत पाहा: त्यानंतर 5 दिवसांत काय झाले?' },
  { day: 9, title: 'Harami आणि Tweezer', learn: C(12, 'Candle शाळा: Harami आणि Tweezer'), practice: QUIZ, task: 'कोणता पॅटर्न मागच्या वर्षी "नाणेफेक" ठरला ते Candle शाळेच्या शेवटच्या पानावर पाहा.' },
  { day: 10, title: 'तीन Candles चे पॅटर्न', learn: L('i0b-patterns3', 'तीन Candles चे पॅटर्न'), practice: C(16, 'Candle शाळा: Morning Star आणि Evening Star'), task: 'Morning Star च्या तीन दिवसांची गोष्ट स्वतःच्या शब्दांत सांगा.' },
  { day: 11, title: 'SMA, EMA, RSI, ATR', learn: L('i2-indicators', 'SMA, EMA, RSI आणि ATR'), practice: { label: 'शेअर शोधा: RSI आणि ATR पाहा', href: '#/search' }, task: 'ज्या शेअरचा RSI 70 च्या वर आहे असा एक शेअर शोधा. त्याचा अर्थ काय?' },
  { day: 12, title: 'Trend ओळखा', learn: { label: 'Candle शाळा: नियम 1, आधी Trend', href: '#/candles?step=0' }, practice: { label: '"आज" पानावरचा बाजाराचा मूड वाचा', href: '#/' }, task: 'NIFTY आज 20 दिवसांच्या सरासरीच्या वर आहे की खाली? त्यामुळे आज खरेदी करावी की नाही?' },
  { day: 13, title: 'NIFTY पेक्षा मजबूत शेअर्स', learn: { label: '"आज" पानावरील सर्वात मजबूत शेअर्स', href: '#/' }, practice: { label: 'शेअर शोधा: सर्वात मजबूत शेअर उघडा', href: '#/search' }, task: 'सर्वात मजबूत 5 शेअर्सपैकी कितींचा Trend वर आहे ते मोजा.' },
  { day: 14, title: 'आठवड्याचा आढावा', learn: { label: 'Candle शाळा: सगळ्या पॅटर्नचा निकाल', href: '#/candles?step=20' }, practice: QUIZ, task: 'क्विझमध्ये 5 पैकी किमान 4 बरोबर आणा. चुकलेल्या पॅटर्नचे पान पुन्हा वाचा.' },
  // आठवडा 3: नियम आणि तपासणी
  { day: 15, title: 'Breakout', learn: L('i1-breakout', 'Breakout ट्रेडिंग'), practice: DRILL, task: 'चार्ट सरावात 5 निर्णय घ्या. प्रत्येक निर्णयानंतरचे "का" स्पष्टीकरण वाचा.' },
  { day: 16, title: 'नियम खरंच चालतो का?', learn: { label: 'Setup प्रयोगशाळा', href: '#/lab' }, practice: { label: 'हा Setup खरंच चालतो का?', href: '#/proof' }, task: 'प्रयोगशाळेतील सर्वोत्तम नियमाच्या 3 अटी लिहून ठेवा.' },
  { day: 17, title: 'Backtest', learn: L('i4-backtest', 'Backtest आणि Paper Trading'), practice: { label: 'Backtest चालवा', href: '#/backtest' }, task: 'एक Backtest चालवा: खर्च वजा करून निकाल किती बदलला ते पाहा.' },
  { day: 18, title: 'पहिला सराव व्यवहार', learn: { label: '"आज" पानावरच्या तपासलेल्या कल्पना', href: '#/' }, practice: { label: 'सराव पान: 5 प्रश्नांची checklist', href: '#/journal' }, task: 'एक सराव व्यवहार नोंदवा. 5 प्रश्नांपैकी कोणत्याला "हो" म्हणता आले नाही तर व्यवहार घेऊ नका.' },
  { day: 19, title: 'धोका-रक्षक', learn: L('a4-psychology', 'Risk Management आणि मनाची शिस्त'), practice: { label: 'सेटिंग्ज: धोका-रक्षकाच्या मर्यादा', href: '#/settings' }, task: 'दिवसाची आणि महिन्याची तोटा-मर्यादा तुमच्या भांडवलानुसार ठरवा आणि जतन करा.' },
  { day: 20, title: 'चार्ट सराव', learn: { label: 'Candle शाळा: Three White Soldiers आणि Three Black Crows', href: '#/candles?step=18' }, practice: DRILL, task: '10 निर्णयांनंतर तुमचा एकूण R सगळे घेतले असते त्यापेक्षा चांगला आहे का?' },
  { day: 21, title: 'आठवड्याचा आढावा', learn: { label: 'सराव पान: आठवड्याचा आढावा', href: '#/journal' }, practice: QUIZ, task: 'आठवड्याच्या आढाव्यातील "पुढच्या आठवड्यात यावर लक्ष द्या" वाचा आणि लिहून ठेवा.' },
  // आठवडा 4: Intraday, F&O आणि गुंतवणूक
  { day: 22, title: 'VWAP आणि दिवसभराचा जोर', learn: L('i3-vwap', 'VWAP आणि दिवसभराचा जोर'), practice: { label: 'Intraday साठी कोणते शेअर्स?', href: '#/intraday' }, task: 'Intraday च्या 7 नियमांपैकी तुम्हाला सगळ्यात अवघड कोणता वाटतो ते लिहा.' },
  { day: 23, title: 'Intraday ची तयारी', learn: { label: 'Intraday सराव कसा करायचा', href: '#/intraday' }, practice: { label: 'शेअर शोधा: उद्या Intraday करावा का?', href: '#/search' }, task: '3 शेअर्स शोधा. "टाळा" आलेल्या शेअरचे कारण वाचा.' },
  { day: 24, title: 'Futures', learn: L('a1-futures', 'Futures आणि Open Interest'), practice: { label: 'F&O कॅल्क्युलेटर', href: '#/fno' }, task: 'एका Lot ची Contract Value आणि भाव 1% हलला तर नफा/तोटा किती ते काढा.' },
  { day: 25, title: 'Options', learn: L('a2-options', 'Options ची ओळख'), practice: { label: 'Options Lab', href: '#/options' }, task: 'Call Option खरेदीचा Breakeven काढा: Strike Price + Premium.' },
  { day: 26, title: 'Payoff आणि Greeks', learn: L('a3-payoff', 'Payoff, IV आणि Greeks'), practice: { label: 'F&O कसे सुरू करायचे', href: '#/fno' }, task: 'F&O च्या 9 पायऱ्यांपैकी तुम्ही कोणत्या पायरीवर आहात ते ठरवा.' },
  { day: 27, title: 'दीर्घकालीन गुंतवणूक', learn: { label: 'गुंतवणूक: SIP आणि Index Fund', href: '#/invest' }, practice: { label: 'SIP कॅल्क्युलेटर', href: '#/invest' }, task: 'दरमहा किती SIP करू शकता आणि 10 वर्षांनी ती किती होऊ शकते ते पाहा.' },
  { day: 28, title: 'चांगली कंपनी कशी ओळखायची', learn: { label: 'गुंतवणूक: P/E, ROE, कर्ज', href: '#/invest' }, practice: { label: 'शेअर शोधा: एका कंपनीचा Trend पाहा', href: '#/search' }, task: 'एका कंपनीचा P/E, ROE आणि Debt/Equity broker ॲप किंवा कंपनीच्या अहवालातून शोधा आणि तपासणी यादीशी जुळवा.' },
  { day: 29, title: 'महिन्याचा हिशोब', learn: { label: 'सराव पान: महिन्याचा अहवाल', href: '#/journal' }, practice: { label: 'Backup फाइल डाउनलोड करा', href: '#/settings' }, task: 'सगळ्यात महाग चूक कोणती होती? पुढच्या महिन्यासाठी एक नियम लिहा.' },
  { day: 30, title: 'पुढचा मार्ग', learn: { label: 'सराव पान: तुमचा मार्ग', href: '#/journal' }, practice: QUIZ, task: 'पुढचे 30 सराव व्यवहार पूर्ण होईपर्यंत खरे पैसे लावणार नाही, असे स्वतःला लिहून द्या.' },
];
