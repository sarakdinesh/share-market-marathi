import type { Lesson, LessonChart } from '../types';
import type { PatternId } from '../../lib/patterns';
import { patternGuide } from './patternGuide';

/** Lesson chart built from the pattern guide's picture, with the pattern candles highlighted. */
function pic(id: PatternId, title: string, caption: string): { type: 'chart'; chart: LessonChart } {
  const g = patternGuide(id)!;
  const n = g.bars.length;
  return { type: 'chart', chart: { title, caption, bars: g.bars.map((b) => [...b] as LessonChart['bars'][number]), highlight: [n - g.group, n - 1] } };
}

export const patternLessonBeginner: Lesson = {
  id: 'b2b-patterns1',
  level: 'beginner',
  title: 'एका Candle चे पॅटर्न',
  summary: 'Doji, Hammer, Shooting Star, Marubozu: एकाच Candle मधून खरेदीदार-विक्रेत्यांची लढाई वाचा.',
  minutes: 9,
  blocks: [
    { type: 'p', text: 'काही Candles चा आकार वारंवार दिसतो, आणि त्या आकारावरून खरेदीदार जिंकले की विक्रेते, याचा अंदाज येतो. अशा ओळखीच्या आकारांना [[Candlestick Pattern]] म्हणतात. पॅटर्न वाचताना तीन गोष्टी पाहायच्या: [[Body]] किती मोठी, [[Wick]] कुठे आणि किती लांब, आणि आधीचा [[Trend]] कोणता.' },
    { type: 'p', text: '[[Doji]] म्हणजे Open आणि Close जवळपास सारखे: Body एका रेषेसारखी. याचा अर्थ खरेदीदार आणि विक्रेते बरोबरीत सुटले. मोठ्या तेजीनंतर किंवा घसरणीनंतर Doji आला, तर तो Trend दमल्याचा इशारा असू शकतो.' },
    pic('doji', 'Doji', 'पिवळ्या चौकटीत Doji: वर-खाली Wick आहे, पण Open आणि Close जवळपास एकाच भावावर.'),
    { type: 'p', text: '[[Hammer]] घसरणीनंतर दिसतो: लहान Body वर, आणि खाली Body च्या किमान दुप्पट लांब Wick. भाव खूप खाली गेला, पण खरेदीदारांनी तो परत वर आणला. तोच आकार तेजीनंतर दिसला, तर त्याला [[Hanging Man]] म्हणतात आणि तो मंदीचा इशारा असतो.' },
    pic('hammer', 'Hammer', 'आधी 5 लाल Candles ची घसरण, मग Hammer: लांब खालची Wick दाखवते की खालच्या भावावर खरेदी आली.'),
    { type: 'p', text: '[[Shooting Star]] म्हणजे उलटा Hammer, पण तेजीनंतर: लहान Body खाली आणि वर लांब Wick. भाव वर गेला पण विक्रेत्यांनी तो खाली ढकलला. घसरणीनंतर हाच आकार दिसला तर त्याला [[Inverted Hammer]] म्हणतात.' },
    pic('shootingStar', 'Shooting Star', 'तेजीनंतर Shooting Star: वरची लांब Wick म्हणजे वरच्या भावावर विक्री आली.'),
    { type: 'p', text: '[[Marubozu]] म्हणजे Wick जवळपास नसलेली मोठी Candle: एका बाजूने पूर्ण ताबा. हिरवा Marubozu खरेदीदारांचा, लाल Marubozu विक्रेत्यांचा. [[Spinning Top]] मध्ये Body लहान आणि दोन्ही बाजूंना Wick: बाजार अनिर्णयात आहे.' },
    { type: 'example', text: 'उदाहरण: पाच दिवस भाव ₹540 वरून ₹500 पर्यंत घसरला. आज Open ₹501, Low ₹488, Close ₹503. खालची Wick ₹13 ची आणि Body फक्त ₹2 ची, म्हणून हा Hammer. उद्या Close ₹503 च्या वर झाला तर Confirmation मिळेल; Stop Loss ₹488 च्या खाली.' },
    { type: 'warn', text: 'एकाच Candle चा पॅटर्न सर्वात कमकुवत असतो. पुढची Candle त्याच दिशेने बंद होईपर्यंत Entry घेऊ नका, आणि Stop Loss पॅटर्नच्या High किंवा Low पलीकडे ठेवा.' },
    { type: 'tip', text: 'सर्व पॅटर्नची चित्रे आणि ती कशी वाचायची, हे "Candlestick Patterns" पानावर एकत्र पाहा (शिका → Candlestick Patterns).' },
  ],
  quiz: [
    {
      q: 'घसरणीनंतर लहान Body आणि खाली खूप लांब Wick असलेली Candle म्हणजे कोणता पॅटर्न?',
      options: ['Shooting Star', 'Hammer', 'Marubozu', 'Hanging Man'],
      correct: 1,
      explain: 'घसरणीनंतर खाली लांब Wick म्हणजे Hammer: भाव खाली गेला पण खरेदीदारांनी तो वर आणला. तेजीनंतर हाच आकार Hanging Man असतो.',
    },
    {
      q: 'Doji काय सांगतो?',
      options: ['खरेदीदार पूर्ण जिंकले', 'खरेदीदार आणि विक्रेते बरोबरीत, अनिर्णय', 'बाजार बंद होता', 'Volume शून्य होता'],
      correct: 1,
      explain: 'Doji मध्ये Open आणि Close जवळपास सारखे असतात: दिवसभर लढाई झाली पण कोणीच जिंकले नाही. मोठ्या Trend नंतर तो दमल्याचा इशारा असू शकतो.',
    },
    {
      q: 'Hammer दिसला. Entry कधी घ्यावी?',
      options: ['लगेच, Hammer च्या Close वर', 'पुढची Candle Hammer च्या वर बंद झाल्यावर, Stop Loss Hammer च्या Low खाली', 'कधीच नाही', 'Stop Loss शिवाय कधीही'],
      correct: 1,
      explain: 'एकटा पॅटर्न फक्त इशारा असतो. पुढची हिरवी Candle Confirmation देते, आणि Hammer चा Low तुटला तर पॅटर्न रद्द होतो, म्हणून Stop Loss तिथे.',
    },
  ],
};

export const patternLessonTwo: Lesson = {
  id: 'i0a-patterns2',
  level: 'intermediate',
  title: 'दोन Candles चे पॅटर्न',
  summary: 'Engulfing, Harami, Piercing Line, Dark Cloud Cover आणि Tweezer: दोन दिवसांत बदललेले वारे.',
  minutes: 9,
  blocks: [
    { type: 'p', text: 'दोन Candles चा पॅटर्न एका Candle पेक्षा जास्त माहिती देतो: कालची बाजू कोणाची होती आणि आज कोणी ताबा घेतला, हे दिसते. नेहमी आधी Trend पाहा, मग कालची Candle, आणि शेवटी आजची Candle कालच्या तुलनेत कुठे उघडली आणि कुठे बंद झाली.' },
    { type: 'p', text: '[[Bullish Engulfing]]: घसरणीनंतर एक लाल Candle, आणि आजची हिरवी Candle कालची पूर्ण Body झाकते (आज Open कालच्या Close खाली, आज Close कालच्या Open वर). विक्रेत्यांचा पूर्ण दिवस खरेदीदारांनी एका दिवसात पुसला. उलटा आकार तेजीनंतर दिसला तर तो [[Bearish Engulfing]].' },
    pic('bullishEngulfing', 'Bullish Engulfing', 'चौकटीतली दुसरी हिरवी Candle पहिल्या लाल Candle ची पूर्ण Body झाकते.'),
    { type: 'p', text: '[[Piercing Line]] हा Engulfing चा थोडा कमकुवत भाऊ: हिरवी Candle कालच्या लाल Body च्या अर्ध्याच्या वर बंद होते, पण पूर्ण झाकत नाही. तेजीनंतर त्याचा उलटा आकार म्हणजे [[Dark Cloud Cover]]: लाल Candle कालच्या हिरव्या Body च्या अर्ध्याच्या खाली बंद होते.' },
    pic('darkCloudCover', 'Dark Cloud Cover', 'तेजीनंतर आज भाव वर उघडला, पण कालच्या हिरव्या Body च्या अर्ध्याच्या खाली बंद झाला.'),
    { type: 'p', text: '[[Bullish Harami]] मध्ये मोठ्या लाल Candle नंतर एक लहान Candle येते, जी पूर्णपणे कालच्या Body आत असते: घसरणीचा जोर थांबला. [[Bearish Harami]] तेजीनंतर तसाच. [[Tweezer Bottom]] मध्ये दोन Candles चा Low जवळपास सारखा असतो: त्या भावावर दोनदा खरेदी आली. [[Tweezer Top]] मध्ये High सारखा.' },
    { type: 'example', text: 'उदाहरण: कालची Candle Open ₹520, Close ₹508 (लाल). आज Open ₹506, Close ₹523. आजची Body ₹506 ते ₹523, कालची ₹508 ते ₹520 पूर्ण झाकते, म्हणून Bullish Engulfing. Stop Loss आजच्या Low च्या खाली.' },
    { type: 'warn', text: 'Support किंवा Resistance जवळ आणि जास्त Volume सोबत आलेला पॅटर्न जास्त विश्वासार्ह असतो. Trend च्या मध्ये कुठेही दिसलेला पॅटर्न अनेकदा फसतो.' },
  ],
  quiz: [
    {
      q: 'कालची लाल Body ₹508 ते ₹520. आजची हिरवी Body ₹506 ते ₹523. हा कोणता पॅटर्न?',
      options: ['Bullish Harami', 'Bullish Engulfing', 'Dark Cloud Cover', 'Tweezer Top'],
      correct: 1,
      explain: 'आजची हिरवी Body कालची संपूर्ण लाल Body झाकते (₹506 < ₹508 आणि ₹523 > ₹520), म्हणून Bullish Engulfing.',
    },
    {
      q: 'Piercing Line आणि Bullish Engulfing मध्ये फरक काय?',
      options: ['काहीच नाही', 'Piercing Line मध्ये हिरवी Candle कालच्या लाल Body च्या फक्त अर्ध्याच्या वर बंद होते, पूर्ण झाकत नाही', 'Piercing Line तेजीनंतर येते', 'Piercing Line मध्ये तीन Candles असतात'],
      correct: 1,
      explain: 'Engulfing मध्ये कालची Body पूर्ण झाकली जाते. Piercing Line मध्ये हिरवा Close कालच्या Body च्या अर्ध्याच्या वर असतो पण कालच्या Open खाली, म्हणून तो थोडा कमकुवत.',
    },
    {
      q: 'मोठ्या हिरव्या Candle नंतर तिच्या Body आत बसणारी लहान लाल Candle तेजीनंतर आली. हा कोणता पॅटर्न?',
      options: ['Bearish Harami', 'Bearish Engulfing', 'Tweezer Bottom', 'Hammer'],
      correct: 0,
      explain: 'लहान Candle मोठ्या Body आत आहे, म्हणून Harami; तेजीनंतर आणि लाल, म्हणून Bearish Harami: तेजीचा जोर थांबल्याचा इशारा.',
    },
  ],
};

export const patternLessonThree: Lesson = {
  id: 'i0b-patterns3',
  level: 'intermediate',
  title: 'तीन Candles चे पॅटर्न',
  summary: 'Morning Star, Evening Star, Three White Soldiers आणि Three Black Crows.',
  minutes: 8,
  blocks: [
    { type: 'p', text: 'तीन Candles चे पॅटर्न एक छोटी गोष्ट सांगतात: पहिल्या Candle मध्ये जुना Trend, दुसऱ्यात थांबा किंवा अनिर्णय, आणि तिसऱ्यात नवी बाजू ताबा घेते. तिसरी Candle स्वतःच एक प्रकारची Confirmation असल्याने हे पॅटर्न सहसा जास्त विश्वासार्ह मानले जातात.' },
    { type: 'p', text: '[[Morning Star]]: घसरणीनंतर (1) मोठी लाल Candle, (2) खाली उघडलेली लहान Body ची Candle किंवा Doji, (3) मोठी हिरवी Candle जी पहिल्या लाल Body च्या अर्ध्याच्या वर बंद होते. रात्र संपून सकाळ झाली, म्हणून हे नाव. तेजीनंतर त्याचा उलटा आकार म्हणजे [[Evening Star]].' },
    pic('morningStar', 'Morning Star', 'चौकटीत: मोठी लाल, मग लहान Candle, मग पहिल्या लाल Body च्या अर्ध्याच्या वर बंद झालेली हिरवी Candle.'),
    { type: 'p', text: '[[Three White Soldiers]]: सलग तीन मोठ्या हिरव्या Candles, प्रत्येक आधीच्या Body मध्ये उघडते आणि नवीन High जवळ बंद होते. खरेदीदारांचा सलग तीन दिवस जोर. [[Three Black Crows]] त्याचा उलटा: तेजीनंतर सलग तीन मोठ्या लाल Candles.' },
    pic('threeBlackCrows', 'Three Black Crows', 'तेजीनंतर सलग तीन लाल Candles, प्रत्येक आधीच्या Close च्या खाली बंद.'),
    { type: 'example', text: 'उदाहरण: Morning Star ची तिसरी हिरवी Candle ₹512 ला बंद झाली, आणि मधल्या लहान Candle चा Low ₹496 होता. Entry ₹512 जवळ, Stop Loss ₹496 च्या खाली, म्हणजे प्रति शेअर सुमारे ₹16 धोका. Target किमान ₹32 वर (Risk Reward 1:2).' },
    { type: 'warn', text: 'Three White Soldiers नंतर भाव आधीच खूप वर गेलेला असतो. उशिरा Entry घेतली तर Stop Loss लांब पडतो; Position Size कमी करा किंवा थोड्या माघारीची वाट पाहा.' },
  ],
  quiz: [
    {
      q: 'Morning Star ची तिसरी Candle कशी असावी?',
      options: ['लहान Doji', 'मोठी हिरवी, पहिल्या लाल Body च्या अर्ध्याच्या वर बंद', 'मोठी लाल', 'Wick नसलेली लाल'],
      correct: 1,
      explain: 'तिसरी मोठी हिरवी Candle दाखवते की खरेदीदारांनी ताबा घेतला. ती पहिल्या लाल Body च्या अर्ध्याच्या वर बंद झाली तरच पॅटर्न पूर्ण होतो.',
    },
    {
      q: 'तेजीनंतर सलग तीन मोठ्या लाल Candles म्हणजे?',
      options: ['Three White Soldiers', 'Morning Star', 'Three Black Crows', 'Tweezer Bottom'],
      correct: 2,
      explain: 'सलग तीन मजबूत लाल Candles म्हणजे Three Black Crows: विक्रेत्यांचा सलग तीन दिवस जोर, तेजी संपल्याचा इशारा.',
    },
    {
      q: 'Morning Star वर Entry घेतली. Stop Loss कुठे ठेवणे योग्य?',
      options: ['पॅटर्नच्या सर्वात खालच्या Low च्या (मधल्या Candle च्या) खाली', 'Entry च्या ₹1 खाली', 'Stop Loss नको', 'तिसऱ्या Candle च्या High वर'],
      correct: 0,
      explain: 'मधल्या Candle चा Low तुटला तर पॅटर्नची गोष्टच खोटी ठरते, म्हणून Stop Loss त्याच्या थोडा खाली.',
    },
  ],
};
