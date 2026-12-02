import type { PatternBias, PatternId } from '../../lib/patterns';

/** One entry per Candlestick Pattern: a picture (sample candles) and how to read it, in Marathi. */
export interface PatternGuide {
  id: PatternId;
  group: 1 | 2 | 3;
  bias: PatternBias;
  /** where it usually appears */
  context: 'afterDown' | 'afterUp' | 'any';
  /** कसा ओळखायचा: step-by-step reading of the picture */
  look: string[];
  /** काय सांगतो */
  signal: string;
  /** दुजोरा आणि वापर */
  confirm: string;
  /** picture: context candles + pattern candles as [open, high, low, close] */
  bars: [number, number, number, number][];
}

type B = [number, number, number, number];
const r = (n: number) => Math.round(n * 20) / 20;

/** Five context candles trending down (or up) ending near `end`. */
function trend(dir: 'down' | 'up', end = 500): B[] {
  const step = dir === 'down' ? -0.011 : 0.011;
  let prev = end / Math.pow(1 + step, 5);
  const out: B[] = [];
  for (let k = 0; k < 5; k++) {
    const o = prev * (1 - step * 0.1);
    const c = prev * (1 + step);
    out.push([r(o), r(Math.max(o, c) * 1.002), r(Math.min(o, c) * 0.998), r(c)]);
    prev = c;
  }
  return out;
}

/** Pattern candles relative to the last context close P. Each tuple is [open, high, low, close] as multiples of P. */
function withPattern(dir: 'down' | 'up', rel: [number, number, number, number][]): B[] {
  const ctx = trend(dir);
  const P = ctx[ctx.length - 1][3];
  return [...ctx, ...rel.map(([o, h, l, c]) => [r(o * P), r(h * P), r(l * P), r(c * P)] as B)];
}

export const patternGuideMr: PatternGuide[] = [
  // ───────── एका Candle चे
  {
    id: 'doji',
    group: 1,
    bias: 'neutral',
    context: 'any',
    look: ['Open आणि Close जवळजवळ एकाच भावाला: Body जवळपास नाही, फक्त आडवी रेघ.', 'वर आणि खाली Wick दिसतात (लांब किंवा लहान).'],
    signal: 'खरेदीदार आणि विक्रेते बरोबरीत: बाजार निर्णय घेऊ शकला नाही. मोठ्या वाढीनंतर किंवा घसरणीनंतर आला तर Trend थकतोय असा इशारा.',
    confirm: 'Doji एकटा दिशा सांगत नाही. पुढची Candle Doji च्या High वर बंद झाली तर तेजी, Low खाली बंद झाली तर मंदी.',
    bars: withPattern('up', [[1.002, 1.012, 0.992, 1.0025]]),
  },
  {
    id: 'spinningTop',
    group: 1,
    bias: 'neutral',
    context: 'any',
    look: ['Body लहान (पूर्ण Candle च्या साधारण 10–30%).', 'वरची आणि खालची Wick दोन्ही लांब, साधारण सारखी.'],
    signal: 'दोन्ही बाजूंनी जोर लावला पण कोणीच जिंकले नाही: अनिश्चितता. चालू Trend चा वेग कमी होत आहे.',
    confirm: 'Doji सारखेच: पुढची Candle कोणत्या बाजूला बंद होते त्यावरून दिशा ठरवा.',
    bars: withPattern('up', [[1.001, 1.012, 0.993, 1.004]]),
  },
  {
    id: 'marubozu',
    group: 1,
    bias: 'bullish',
    context: 'any',
    look: ['खूप मोठी Body.', 'वर-खाली Wick जवळजवळ नाहीत: हिरव्यामध्ये Open = Low आणि Close = High.'],
    signal: 'Open पासून Close पर्यंत एकाच बाजूचे पूर्ण वर्चस्व. हिरवा Marubozu म्हणजे जोरदार खरेदी; लाल म्हणजे जोरदार विक्री. Trend पुढे चालू राहण्याचा संकेत.',
    confirm: 'Resistance च्या वर असा हिरवा Marubozu आला तर Breakout मजबूत. पुढच्या Candle ने Marubozu चा अर्धा भाग तोडू नये.',
    bars: withPattern('up', [[1.001, 1.025, 1.001, 1.025]]),
  },
  {
    id: 'hammer',
    group: 1,
    bias: 'bullish',
    context: 'afterDown',
    look: ['आधी घसरण (Downtrend).', 'लहान Body वरच्या टोकाला.', 'खालची Wick Body च्या किमान दुप्पट लांब; वरची Wick जवळपास नाही.'],
    signal: 'दिवसभरात विक्रेत्यांनी भाव खूप खाली नेला, पण खरेदीदारांनी तो परत वर आणला: घसरण संपून तेजीकडे वळण्याचा संकेत.',
    confirm: 'पुढची Candle Hammer च्या High च्या वर बंद झाली की दुजोरा. Stop Loss Hammer च्या Low च्या खाली. Support जवळ असेल तर अधिक विश्वासार्ह.',
    bars: withPattern('down', [[0.998, 1.0005, 0.985, 1.0]]),
  },
  {
    id: 'hangingMan',
    group: 1,
    bias: 'bearish',
    context: 'afterUp',
    look: ['आधी वाढ (Uptrend).', 'आकार Hammer सारखाच: लहान Body वर, लांब खालची Wick.'],
    signal: 'वरच्या पातळीवर दिवसात अचानक मोठी विक्री आली होती: खरेदीदार कमकुवत होत आहेत, मंदीचा इशारा.',
    confirm: 'पुढची Candle Hanging Man च्या Low खाली बंद झाली तरच पक्का मानावा. Stop Loss Hanging Man च्या High च्या वर.',
    bars: withPattern('up', [[1.004, 1.0045, 0.989, 1.002]]),
  },
  {
    id: 'invertedHammer',
    group: 1,
    bias: 'bullish',
    context: 'afterDown',
    look: ['आधी घसरण.', 'लहान Body खालच्या टोकाला.', 'वरची Wick Body च्या किमान दुप्पट लांब; खालची Wick जवळपास नाही.'],
    signal: 'घसरणीनंतर खरेदीदारांनी पहिल्यांदा भाव वर ढकलण्याचा प्रयत्न केला: तेजीकडे वळण्याचा प्राथमिक संकेत.',
    confirm: 'हा कमकुवत संकेत आहे; पुढची Candle Inverted Hammer च्या High वर बंद झाली तरच विचार करा.',
    bars: withPattern('down', [[0.996, 1.012, 0.9955, 0.999]]),
  },
  {
    id: 'shootingStar',
    group: 1,
    bias: 'bearish',
    context: 'afterUp',
    look: ['आधी वाढ किंवा Resistance जवळ.', 'लहान Body खालच्या टोकाला.', 'वरची Wick Body च्या किमान दुप्पट लांब.'],
    signal: 'भाव वर नेला गेला पण तिथे जोरदार विक्री आली आणि खाली बंद झाला: तेजी संपून मंदीकडे वळण्याचा संकेत.',
    confirm: 'पुढची Candle Shooting Star च्या Low खाली बंद झाली की दुजोरा. Stop Loss Shooting Star च्या High च्या वर.',
    bars: withPattern('up', [[1.003, 1.018, 1.0005, 1.001]]),
  },
  // ───────── दोन Candles चे
  {
    id: 'bullishEngulfing',
    group: 2,
    bias: 'bullish',
    context: 'afterDown',
    look: ['पहिली Candle लाल.', 'दुसरी हिरवी आणि मोठी: तिची Body पहिल्या लाल Body ला पूर्ण झाकते (खाली उघडून वर बंद).'],
    signal: 'विक्रेत्यांचा पूर्ण दिवस खरेदीदारांनी एका दिवसात पुसून टाकला: मजबूत तेजीचा संकेत.',
    confirm: 'Support जवळ आणि जास्त Volume सह आला तर अधिक विश्वासार्ह. Stop Loss दोन्ही Candles च्या सर्वात कमी Low खाली.',
    bars: withPattern('down', [[0.999, 0.9995, 0.988, 0.99], [0.988, 1.005, 0.986, 1.003]]),
  },
  {
    id: 'bearishEngulfing',
    group: 2,
    bias: 'bearish',
    context: 'afterUp',
    look: ['पहिली Candle हिरवी.', 'दुसरी लाल आणि मोठी: तिची Body पहिल्या हिरव्या Body ला पूर्ण झाकते.'],
    signal: 'खरेदीदारांचा पूर्ण दिवस विक्रेत्यांनी उलटवला: मजबूत मंदीचा संकेत.',
    confirm: 'Resistance जवळ आणि जास्त Volume सह आला तर अधिक विश्वासार्ह. Stop Loss दोन्ही Candles च्या सर्वोच्च High वर.',
    bars: withPattern('up', [[1.001, 1.012, 1.0, 1.01], [1.012, 1.014, 0.995, 0.997]]),
  },
  {
    id: 'piercingLine',
    group: 2,
    bias: 'bullish',
    context: 'afterDown',
    look: ['पहिली मोठी लाल Candle.', 'दुसरी हिरवी: कालच्या Close च्या खाली उघडते.', 'पण कालच्या लाल Body च्या अर्ध्याहून वर बंद होते (पूर्ण झाकत नाही).'],
    signal: 'खाली उघडल्यानंतरही खरेदीदारांनी अर्ध्याहून जास्त घसरण भरून काढली: तेजीचा संकेत, Engulfing पेक्षा थोडा कमकुवत.',
    confirm: 'पुढची Candle पहिल्या लाल Candle च्या Open वर गेली तर पक्का दुजोरा.',
    bars: withPattern('down', [[0.999, 1.0, 0.984, 0.985], [0.981, 0.995, 0.98, 0.994]]),
  },
  {
    id: 'darkCloudCover',
    group: 2,
    bias: 'bearish',
    context: 'afterUp',
    look: ['पहिली मोठी हिरवी Candle.', 'दुसरी लाल: कालच्या Close च्या वर उघडते.', 'पण कालच्या हिरव्या Body च्या अर्ध्याहून खाली बंद होते.'],
    signal: 'वर उघडल्यानंतर विक्रेत्यांनी अर्ध्याहून जास्त वाढ पुसली: तेजीवर "काळा ढग", मंदीचा संकेत.',
    confirm: 'पुढची Candle पहिल्या हिरव्या Candle च्या Open खाली गेली तर पक्का दुजोरा.',
    bars: withPattern('up', [[1.001, 1.016, 1.0, 1.015], [1.019, 1.02, 1.005, 1.006]]),
  },
  {
    id: 'bullishHarami',
    group: 2,
    bias: 'bullish',
    context: 'afterDown',
    look: ['पहिली मोठी लाल Candle.', 'दुसरी लहान हिरवी Candle, जिची Body पहिल्या Body च्या आत पूर्ण बसते (आईच्या पोटातील बाळासारखी).'],
    signal: 'घसरणीचा वेग अचानक थांबला: विक्रेत्यांचा जोर ओसरतोय.',
    confirm: 'कमकुवत संकेत. पुढची Candle पहिल्या लाल Candle च्या Open च्या वर बंद झाली तर दुजोरा.',
    bars: withPattern('down', [[0.999, 1.0, 0.974, 0.975], [0.979, 0.99, 0.977, 0.987]]),
  },
  {
    id: 'bearishHarami',
    group: 2,
    bias: 'bearish',
    context: 'afterUp',
    look: ['पहिली मोठी हिरवी Candle.', 'दुसरी लहान लाल Candle, जिची Body पहिल्या Body च्या आत पूर्ण बसते.'],
    signal: 'वाढीचा वेग अचानक थांबला: खरेदीदारांचा जोर ओसरतोय.',
    confirm: 'कमकुवत संकेत. पुढची Candle पहिल्या हिरव्या Candle च्या Open खाली बंद झाली तर दुजोरा.',
    bars: withPattern('up', [[1.001, 1.026, 1.0, 1.025], [1.021, 1.023, 1.011, 1.013]]),
  },
  {
    id: 'tweezerBottom',
    group: 2,
    bias: 'bullish',
    context: 'afterDown',
    look: ['आधी घसरण.', 'पहिली लाल, दुसरी हिरवी Candle.', 'दोघांचा Low जवळजवळ एकाच भावाला (चिमट्याची दोन टोके).'],
    signal: 'एकाच पातळीवर दोन वेळा खरेदीदारांनी भाव रोखला: तिथे Support तयार झाला, तेजीचा संकेत.',
    confirm: 'Stop Loss त्या समान Low च्या थोडे खाली. पुढची Candle वर बंद झाली की दुजोरा.',
    bars: withPattern('down', [[0.999, 1.0, 0.985, 0.99], [0.99, 0.999, 0.9851, 0.998]]),
  },
  {
    id: 'tweezerTop',
    group: 2,
    bias: 'bearish',
    context: 'afterUp',
    look: ['आधी वाढ.', 'पहिली हिरवी, दुसरी लाल Candle.', 'दोघांचा High जवळजवळ एकाच भावाला.'],
    signal: 'एकाच पातळीवर दोन वेळा विक्री आली: तिथे Resistance तयार झाला, मंदीचा संकेत.',
    confirm: 'Stop Loss त्या समान High च्या थोडे वर. पुढची Candle खाली बंद झाली की दुजोरा.',
    bars: withPattern('up', [[1.001, 1.015, 1.0, 1.01], [1.01, 1.0149, 1.001, 1.002]]),
  },
  // ───────── तीन Candles चे
  {
    id: 'morningStar',
    group: 3,
    bias: 'bullish',
    context: 'afterDown',
    look: ['पहिली: मोठी लाल Candle (घसरण चालू).', 'दुसरी: लहान Body ची Candle किंवा Doji, बहुतेक खाली (अनिश्चितता: "तारा").', 'तिसरी: मोठी हिरवी Candle, जी पहिल्या लाल Body च्या अर्ध्याहून वर बंद होते.'],
    signal: 'रात्र संपून सकाळ: विक्रेते थकले, मधल्या दिवशी कोणी जिंकले नाही, आणि तिसऱ्या दिवशी खरेदीदारांनी ताबा घेतला. मजबूत तेजीचा संकेत.',
    confirm: 'तिसऱ्या Candle चा Volume जास्त असेल तर अधिक विश्वासार्ह. Stop Loss मधल्या Candle च्या Low खाली.',
    bars: withPattern('down', [[0.999, 1.0, 0.974, 0.975], [0.972, 0.976, 0.968, 0.973], [0.976, 0.993, 0.975, 0.992]]),
  },
  {
    id: 'eveningStar',
    group: 3,
    bias: 'bearish',
    context: 'afterUp',
    look: ['पहिली: मोठी हिरवी Candle (वाढ चालू).', 'दुसरी: लहान Body ची Candle किंवा Doji, बहुतेक वर.', 'तिसरी: मोठी लाल Candle, जी पहिल्या हिरव्या Body च्या अर्ध्याहून खाली बंद होते.'],
    signal: 'दिवस मावळला: खरेदीदार थकले आणि विक्रेत्यांनी ताबा घेतला. मजबूत मंदीचा संकेत.',
    confirm: 'तिसऱ्या Candle चा Volume जास्त असेल तर अधिक विश्वासार्ह. Stop Loss मधल्या Candle च्या High वर.',
    bars: withPattern('up', [[1.001, 1.026, 1.0, 1.025], [1.028, 1.032, 1.024, 1.027], [1.024, 1.025, 1.007, 1.008]]),
  },
  {
    id: 'threeWhiteSoldiers',
    group: 3,
    bias: 'bullish',
    context: 'afterDown',
    look: ['सलग तीन मोठ्या हिरव्या Candles.', 'प्रत्येक Candle आधीच्या Body च्या आत उघडते आणि आधीपेक्षा वर बंद होते.', 'वरच्या Wick लहान: Close दिवसाच्या High जवळ.'],
    signal: 'तीन दिवस सलग खरेदीदारांचे वर्चस्व: Trend तेजीकडे वळल्याचा मजबूत संकेत.',
    confirm: 'खूप मोठ्या वाढीनंतर आले तर RSI खूप वर गेलेला असू शकतो; अशा वेळी थोड्या घसरणीची वाट पाहा.',
    bars: withPattern('down', [[1.0, 1.017, 0.999, 1.015], [1.01, 1.03, 1.009, 1.028], [1.022, 1.044, 1.021, 1.042]]),
  },
  {
    id: 'threeBlackCrows',
    group: 3,
    bias: 'bearish',
    context: 'afterUp',
    look: ['सलग तीन मोठ्या लाल Candles.', 'प्रत्येक Candle आधीच्या Body च्या आत उघडते आणि आधीपेक्षा खाली बंद होते.', 'खालच्या Wick लहान: Close दिवसाच्या Low जवळ.'],
    signal: 'तीन दिवस सलग विक्रेत्यांचे वर्चस्व: Trend मंदीकडे वळल्याचा मजबूत संकेत.',
    confirm: 'मोठ्या घसरणीनंतर आले तर RSI खूप खाली असू शकतो; नवीन Short घेताना जपून.',
    bars: withPattern('up', [[1.0, 1.001, 0.983, 0.985], [0.99, 0.991, 0.97, 0.972], [0.978, 0.979, 0.956, 0.958]]),
  },
];

export const patternGuide = (id: PatternId) => patternGuideMr.find((g) => g.id === id);
