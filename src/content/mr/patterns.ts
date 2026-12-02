import type { GlossaryEntry } from '../types';

/** Candlestick Patterns: नाव इंग्रजीत (चार्ट ॲप्समध्ये दिसते तसे), अर्थ आणि वापर मराठीत. */
export const patternGlossaryMr: GlossaryEntry[] = [
  {
    term: 'Candlestick Pattern',
    aliases: ['Pattern', 'Patterns'],
    mr: 'Candles मधून तयार होणारी ओळखीची आकृती',
    explain: 'Candlestick Pattern म्हणजे एक, दोन किंवा तीन Candles मिळून तयार होणारी ठराविक आकृती, जी खरेदीदार आणि विक्रेते यांच्यातील ताकद बदलते आहे का हे सुचवते. Pattern एकटा पुरेसा नसतो: तो कुठे तयार झाला (Support/Resistance जवळ?), आधी Trend कोणता होता, आणि पुढची Candle त्याला दुजोरा देते का, हे तपासावे लागते.',
    example: 'Downtrend नंतर ₹480 च्या Support वर Hammer तयार झाला आणि पुढच्या दिवशी Close Hammer च्या High च्या वर गेला: Pattern ला दुजोरा मिळाला.',
  },
  {
    term: 'Body',
    aliases: ['Real Body'],
    mr: 'Candle चा जाड भाग',
    explain: 'Body म्हणजे Candle चा Open आणि Close मधला जाड भाग. मोठी Body म्हणजे एका बाजूचा जोर; लहान Body म्हणजे अनिश्चितता.',
    example: 'Open ₹500, Close ₹510: Body ₹10 ची, हिरवी.',
  },
  // ── एका Candle चे Patterns
  {
    term: 'Doji',
    mr: 'अनिश्चिततेची Candle (Open ≈ Close)',
    explain: 'Doji मध्ये Open आणि Close जवळजवळ सारखे असतात, त्यामुळे Body जवळपास नसते; फक्त वर-खाली Wick दिसतात. याचा अर्थ: खरेदीदार आणि विक्रेते दोघेही जिंकले नाहीत. मोठ्या वाढीनंतर किंवा घसरणीनंतर Doji आला तर तो Trend थकत असल्याचा इशारा असू शकतो. पुढची Candle कोणत्या दिशेने बंद होते यावरून निर्णय घ्या.',
    example: 'Open ₹512.00, High ₹518, Low ₹506, Close ₹512.20: हा Doji. सलग वाढीनंतर आला, तर पुढची Candle ₹506 च्या खाली बंद झाल्यास घसरणीचा दुजोरा.',
  },
  {
    term: 'Hammer',
    mr: 'घसरणीनंतरची हातोड्यासारखी तेजीची Candle',
    explain: 'Hammer मध्ये Body लहान आणि वरच्या टोकाला असते, खालची Wick Body च्या किमान दुप्पट लांब, आणि वरची Wick जवळपास नसते. Downtrend नंतर दिसला तर अर्थ: दिवसभरात भाव खूप खाली नेला गेला, पण खरेदीदारांनी तो परत वर आणला. हा तेजीकडे वळण्याचा संकेत (Bullish Reversal). दुजोरा: पुढची Candle Hammer च्या High च्या वर बंद व्हावी. Stop Loss सहसा Hammer च्या Low खाली.',
    example: 'Low ₹470 पर्यंत गेला पण Close ₹481 (Open ₹479). Support ₹480 जवळ हा Hammer. पुढच्या दिवशी Close ₹485, म्हणून Entry; Stop Loss ₹469.',
  },
  {
    term: 'Inverted Hammer',
    mr: 'घसरणीनंतरचा उलटा हातोडा',
    explain: 'Inverted Hammer मध्ये Body लहान आणि खालच्या टोकाला, वरची Wick लांब असते. Downtrend नंतर आला तर खरेदीदारांनी पहिल्यांदा वर ढकलण्याचा प्रयत्न केला असे दिसते. हा कमकुवत तेजीचा संकेत आहे; पुढच्या Candle चा दुजोरा अधिक महत्त्वाचा.',
    example: 'घसरणीनंतर Open ₹300, High ₹312, Close ₹302. पुढच्या दिवशी Close ₹313 झाला तर तेजीला दुजोरा.',
  },
  {
    term: 'Hanging Man',
    mr: 'वाढीनंतरचा धोक्याचा हातोडा',
    explain: 'Hanging Man दिसायला Hammer सारखाच (लहान Body वर, लांब खालची Wick), पण तो Uptrend नंतर तयार होतो. अर्थ: वरच्या पातळीवर अचानक मोठी विक्री आली होती. हा मंदीचा इशारा (Bearish Reversal), पण पुढची Candle Hanging Man च्या Low खाली बंद झाली तरच पक्का मानावा.',
    example: 'सलग 6 दिवस वाढ, मग Open ₹640, Low ₹622, Close ₹638. पुढच्या दिवशी Close ₹620: Hanging Man ला दुजोरा.',
  },
  {
    term: 'Shooting Star',
    mr: 'वाढीनंतर वर जाऊन पडणारी Candle',
    explain: 'Shooting Star मध्ये Body लहान आणि खालच्या टोकाला, आणि वरची Wick Body च्या किमान दुप्पट लांब. Uptrend किंवा Resistance जवळ दिसला तर अर्थ: भाव वर नेला गेला पण तिथे जोरदार विक्री आली. हा मंदीचा संकेत. दुजोरा: पुढची Candle Shooting Star च्या Low खाली बंद.',
    example: 'Resistance ₹512 जवळ: Open ₹509, High ₹519, Close ₹508. पुढच्या दिवशी Close ₹503: Shooting Star ला दुजोरा.',
  },
  {
    term: 'Marubozu',
    mr: 'Wick नसलेली पूर्ण ताकदीची Candle',
    explain: 'Marubozu ही मोठी Body असलेली आणि जवळपास Wick नसलेली Candle. हिरवा Marubozu म्हणजे Open पासून Close पर्यंत खरेदीदारांचेच वर्चस्व; लाल Marubozu म्हणजे विक्रेत्यांचे. हा Trend चालू राहण्याचा (Continuation) किंवा Breakout ला बळ देणारा संकेत.',
    example: 'Open ₹500 = Low, Close ₹524 = High: हिरवा Marubozu. Resistance ₹512 च्या वर असा Marubozu म्हणजे मजबूत Breakout.',
  },
  {
    term: 'Spinning Top',
    mr: 'लहान Body आणि दोन्ही बाजूंना Wick',
    explain: 'Spinning Top मध्ये Body लहान आणि वर-खाली दोन्ही Wick साधारण सारख्या लांब असतात. अर्थ: दोन्ही बाजूंनी प्रयत्न झाला पण कोणीही जिंकले नाही. Doji सारखाच अनिश्चिततेचा संकेत; Trend थांबू शकतो, पण दिशा पुढची Candle ठरवते.',
    example: 'Open ₹250, High ₹256, Low ₹244, Close ₹251: Spinning Top.',
  },
  // ── दोन Candles चे Patterns
  {
    term: 'Bullish Engulfing',
    mr: 'लाल Candle ला पूर्ण गिळणारी हिरवी Candle',
    explain: 'Bullish Engulfing मध्ये आधी एक लाल Candle आणि नंतर एक मोठी हिरवी Candle, जिची Body आधीच्या लाल Body ला पूर्ण झाकते. Downtrend नंतर किंवा Support वर दिसला तर अर्थ: विक्रेत्यांचा जोर संपून खरेदीदारांनी ताबा घेतला. हा मजबूत तेजीचा संकेत; Volume जास्त असेल तर अधिक विश्वासार्ह.',
    example: 'काल Open ₹505, Close ₹498 (लाल). आज Open ₹497, Close ₹508 (हिरवी). आजची Body कालच्या Body ला पूर्ण झाकते: Bullish Engulfing.',
  },
  {
    term: 'Bearish Engulfing',
    mr: 'हिरव्या Candle ला पूर्ण गिळणारी लाल Candle',
    explain: 'Bearish Engulfing मध्ये आधी हिरवी Candle आणि नंतर मोठी लाल Candle, जिची Body आधीच्या हिरव्या Body ला पूर्ण झाकते. Uptrend नंतर किंवा Resistance जवळ दिसला तर मंदीचा मजबूत संकेत.',
    example: 'काल Open ₹620, Close ₹628 (हिरवी). आज Open ₹630, Close ₹616 (लाल): Bearish Engulfing.',
  },
  {
    term: 'Bullish Harami',
    mr: 'मोठ्या लाल Candle च्या पोटातील लहान हिरवी Candle',
    explain: 'Harami म्हणजे "गर्भवती". Bullish Harami मध्ये आधी मोठी लाल Candle आणि नंतर लहान हिरवी Candle, जिची Body आधीच्या Body च्या आत राहते. अर्थ: घसरणीचा वेग थांबला. Engulfing पेक्षा कमकुवत संकेत, म्हणून दुजोरा आवश्यक.',
    example: 'काल Open ₹540, Close ₹520 (मोठी लाल). आज Open ₹524, Close ₹531: आजची Body कालच्या Body च्या आत. Bullish Harami.',
  },
  {
    term: 'Bearish Harami',
    mr: 'मोठ्या हिरव्या Candle च्या पोटातील लहान लाल Candle',
    explain: 'Bearish Harami मध्ये आधी मोठी हिरवी Candle आणि नंतर लहान लाल Candle, जिची Body आधीच्या Body च्या आत. Uptrend मध्ये याचा अर्थ: वाढीचा वेग थांबला. दुजोरा मिळाल्याशिवाय विक्रीचा निर्णय घेऊ नका.',
    example: 'काल Open ₹400, Close ₹420 (मोठी हिरवी). आज Open ₹417, Close ₹411: Bearish Harami.',
  },
  {
    term: 'Piercing Line',
    mr: 'लाल Candle च्या अर्ध्याच्या वर घुसणारी हिरवी Candle',
    explain: 'Piercing Line मध्ये आधी मोठी लाल Candle; नंतरची हिरवी Candle खाली उघडते (कालच्या Close च्या खाली) पण कालच्या लाल Body च्या अर्ध्याहून वर बंद होते. Downtrend मध्ये हा तेजीचा संकेत; Bullish Engulfing पेक्षा थोडा कमकुवत.',
    example: 'काल Open ₹300, Close ₹288. आज Open ₹286, Close ₹296 (₹294 या अर्ध्या पातळीच्या वर): Piercing Line.',
  },
  {
    term: 'Dark Cloud Cover',
    mr: 'हिरव्या Candle वर आलेला काळा ढग',
    explain: 'Dark Cloud Cover हा Piercing Line चा उलटा. आधी मोठी हिरवी Candle; नंतरची लाल Candle वर उघडते पण कालच्या हिरव्या Body च्या अर्ध्याहून खाली बंद होते. Uptrend मध्ये मंदीचा संकेत.',
    example: 'काल Open ₹700, Close ₹720. आज Open ₹724, Close ₹707 (₹710 या अर्ध्या पातळीच्या खाली): Dark Cloud Cover.',
  },
  {
    term: 'Tweezer Bottom',
    aliases: ['Tweezer'],
    mr: 'एकाच Low वर थांबलेल्या दोन Candles',
    explain: 'Tweezer Bottom मध्ये सलग दोन Candles चा Low जवळजवळ सारखा असतो: आधीची लाल, नंतरची हिरवी. अर्थ: त्या पातळीवर दोन वेळा खरेदीदारांनी भाव रोखला, म्हणजे तिथे Support आहे. तेजीचा संकेत.',
    example: 'काल Low ₹455.10 (लाल), आज Low ₹455.30 आणि Close वर (हिरवी): Tweezer Bottom.',
  },
  {
    term: 'Tweezer Top',
    mr: 'एकाच High वर अडलेल्या दोन Candles',
    explain: 'Tweezer Top मध्ये सलग दोन Candles चा High जवळजवळ सारखा असतो: आधीची हिरवी, नंतरची लाल. अर्थ: त्या पातळीवर दोन वेळा विक्री आली, म्हणजे तिथे Resistance आहे. मंदीचा संकेत.',
    example: 'काल High ₹612.40 (हिरवी), आज High ₹612.50 आणि Close खाली (लाल): Tweezer Top.',
  },
  // ── तीन Candles चे Patterns
  {
    term: 'Morning Star',
    mr: 'घसरणीनंतर उगवणारा सकाळचा तारा',
    explain: 'Morning Star तीन Candles चा तेजीचा Pattern: (1) मोठी लाल Candle, (2) लहान Body ची Candle किंवा Doji (अनिश्चितता), (3) मोठी हिरवी Candle जी पहिल्या लाल Body च्या अर्ध्याहून वर बंद होते. Downtrend च्या शेवटी विक्रेते थकले आणि खरेदीदार परतले असा अर्थ. तिसऱ्या Candle चा Volume जास्त असेल तर अधिक विश्वासार्ह.',
    example: '1) Open ₹520, Close ₹500. 2) Open ₹498, Close ₹499 (लहान). 3) Open ₹501, Close ₹515 (₹510 या अर्ध्याच्या वर): Morning Star.',
  },
  {
    term: 'Evening Star',
    mr: 'वाढीनंतर मावळणारा संध्याकाळचा तारा',
    explain: 'Evening Star हा Morning Star चा उलटा, तीन Candles चा मंदीचा Pattern: (1) मोठी हिरवी Candle, (2) लहान Body ची Candle किंवा Doji, (3) मोठी लाल Candle जी पहिल्या हिरव्या Body च्या अर्ध्याहून खाली बंद होते. Uptrend च्या शेवटी खरेदीदार थकल्याचा संकेत.',
    example: '1) Open ₹800, Close ₹825. 2) Open ₹827, Close ₹826. 3) Open ₹823, Close ₹808 (₹812.50 या अर्ध्याच्या खाली): Evening Star.',
  },
  {
    term: 'Three White Soldiers',
    mr: 'तीन सलग मजबूत हिरव्या Candles',
    explain: 'Three White Soldiers मध्ये सलग तीन मोठ्या हिरव्या Candles, प्रत्येक आधीच्या Close पेक्षा जास्त Close सह, आणि Wick लहान. Downtrend किंवा एका पट्ट्यानंतर दिसले तर खरेदीदारांनी पक्का ताबा घेतल्याचा मजबूत तेजीचा संकेत. मात्र खूप मोठ्या वाढीनंतर दिसले तर RSI खूप वर गेलेला असू शकतो, म्हणून जपून.',
    example: 'Close ₹200 → ₹206 → ₹213 → ₹221, तिन्ही दिवस Close High जवळ: Three White Soldiers.',
  },
  {
    term: 'Three Black Crows',
    mr: 'तीन सलग मजबूत लाल Candles',
    explain: 'Three Black Crows मध्ये सलग तीन मोठ्या लाल Candles, प्रत्येक आधीच्या Close पेक्षा कमी Close सह, आणि Close दिवसाच्या Low जवळ. Uptrend नंतर दिसले तर विक्रेत्यांनी ताबा घेतल्याचा मजबूत मंदीचा संकेत.',
    example: 'Close ₹450 → ₹441 → ₹430 → ₹421, तिन्ही दिवस Close Low जवळ: Three Black Crows.',
  },
];
