import type { LanguageCode } from '../types/api';

export type MultilingualText = Partial<Record<LanguageCode, string>> & { en: string };
export type MultilingualList = Partial<Record<LanguageCode, string[]>> & { en: string[] };

export interface SafetyScamGuide {
  id: string;
  accent: 'emerald' | 'coral' | 'gold' | 'aqua';
  iconKey:
    | 'video_off'
    | 'landmark'
    | 'package'
    | 'shield_alert'
    | 'qr'
    | 'trending'
    | 'gift'
    | 'headphones';
  title: MultilingualText;
  explanation: MultilingualText;
  exampleMessage: MultilingualText;
  warningSigns: MultilingualList;
  whatToDo: MultilingualList;
  whatNotToDo: MultilingualList;
}

export const SAFETY_SCAM_GUIDES: SafetyScamGuide[] = [
  {
    id: 'digital-arrest',
    accent: 'coral',
    iconKey: 'video_off',
    title: {
      en: 'Digital Arrest Scams',
      gu: 'ડિજિટલ અરેસ્ટ સ્કેમ',
      hi: 'डिजिटल अरेस्ट स्कैम',
    },
    explanation: {
      en: 'Fraudsters pretend to be CBI, ED, or Cyber Police on WhatsApp video calls and claim your Aadhaar or bank account is linked to crime, keeping you on camera to extort money.',
      gu: 'ઠગ લોકો WhatsApp વીડિયો કૉલ પર નકલી CBI કે પોલીસ બનીને કહે છે કે તમારું આધાર કાર્ડ ગુનામાં ફસાયું છે અને કેમેરા ચાલુ રાખી પૈસા માંગે છે.',
      hi: 'ठग WhatsApp वीडियो कॉल पर नकली CBI या पुलिस बनकर कहते हैं कि आपका आधार कार्ड किसी अपराध में जुड़ा है और वीडियो पर डराकर पैसे वसूलते हैं।',
    },
    exampleMessage: {
      en: '"Do not disconnect this video call. You are under digital arrest. Transfer ₹1,00,000 for verification right now."',
      gu: '"આ વીડિયો કૉલ બંધ કરશો નહીં. તમે ડિજિટલ અરેસ્ટમાં છો. તપાસ માટે તરત ₹૧,૦૦,૦૦૦ ટ્રાન્સફર કરો."',
      hi: '"यह वीडियो कॉल मत काटना। आप डिजिटल अरेस्ट में हैं। वेरिफिकेशन के लिए तुरंत ₹1,00,000 ट्रांसफर करें।"',
    },
    warningSigns: {
      en: ['Video call from unknown number in fake uniform', 'Threat of immediate arrest or secrecy', 'Demand to stay on call alone'],
      gu: ['અજાણ્યા નંબરથી નકલી પોલીસ યુનિફોર્મમાં વીડિયો કૉલ', 'કોઈને ન કહેવાની અને તાત્કાલિક ધરપકડની ધમકી'],
      hi: ['अजनबी नंबर से नकली वर्दी में वीडियो कॉल', 'किसी को न बताने और तुरंत गिरफ्तारी की धमकी'],
    },
    whatToDo: {
      en: ['Disconnect the call immediately', 'Tell your family member right away', 'Report to 1930 Cyber Helpline'],
      gu: ['કૉલ તરત જ કાપી નાખો', 'તમારા પરિવારજનને તરત જણાવો', '૧૯૩૦ સાયબર હેલ્પલાઇન પર કૉલ કરો'],
      hi: ['कॉल तुरंत काट दें', 'तुरंत अपने परिवार को बताएं', '1930 साइबर हेल्पलाइन पर रिपोर्ट करें'],
    },
    whatNotToDo: {
      en: ['Never stay on a forced video call', 'Never transfer money to "clear your name"'],
      gu: ['જબરદસ્તીના વીડિયો કૉલ પર ન રહો', 'નામ બચાવવાના નામે ક્યારેય પૈસા ન મોકલો'],
      hi: ['जबरदस्ती की वीडियो कॉल पर न रुकें', 'केस रफा-दफा करने के लिए कभी पैसे न भेजें'],
    },
  },
  {
    id: 'bank-otp-kyc',
    accent: 'emerald',
    iconKey: 'landmark',
    title: {
      en: 'Bank OTP & KYC Fraud',
      gu: 'બેંક OTP અને KYC છેતરપિંડી',
      hi: 'बैंक OTP और KYC धोखाधड़ी',
    },
    explanation: {
      en: 'Scammers send urgent SMS or call claiming your bank account or PAN KYC will be blocked tonight unless you share your OTP or click a link.',
      gu: 'ઠગ લોકો SMS કે કૉલ કરીને ડરાવે છે કે આજે રાત્રે તમારું બેંક ખાતું કે KYC બંધ થઈ જશે, તરત OTP આપો અથવા લિંક ખોલો.',
      hi: 'ठग SMS या कॉल करके डराते हैं कि आज रात आपका बैंक खाता या KYC बंद हो जाएगा, तुरंत OTP बताएं या लिंक पर क्लिक करें।',
    },
    exampleMessage: {
      en: '"Dear Customer, your SBI KYC is suspended. Update within 2 hours at bit.ly/sbi-kyc or share OTP."',
      gu: '"ગ્રાહક, તમારું બેંક KYC બંધ થયું છે. ૨ કલાકમાં અપડેટ કરવા OTP આપો અથવા લિંક પર ક્લિક કરો."',
      hi: '"प्रिय ग्राहक, आपका बैंक KYC निलंबित हो गया है। 2 घंटे में अपडेट करने के लिए OTP साझा करें।"',
    },
    warningSigns: {
      en: ['Urgent 2-hour account block threats', 'Shortened suspicious links (bit.ly)', 'Asking for OTP, PIN, or CVV'],
      gu: ['૨ કલાકમાં ખાતું બંધ થવાની ધમકી', 'શંકાસ્પદ ટૂંકી લિંક્સ', 'OTP, PIN કે CVV ની માંગણી'],
      hi: ['2 घंटे में खाता बंद होने का डर', 'संदिग्ध छोटे लिंक', 'OTP, PIN या CVV मांगना'],
    },
    whatToDo: {
      en: ['Visit your bank branch in person', 'Call the official number on the back of your bank card'],
      gu: ['રૂબરૂ બેંક શાખાની મુલાકાત લો', 'તમારા કાર્ડ પાછળ લખેલા સત્તાવાર નંબર પર કૉલ કરો'],
      hi: ['अपनी बैंक शाखा में सीधे जाएं', 'अपने बैंक कार्ड के पीछे लिखे आधिकारिक नंबर पर कॉल करें'],
    },
    whatNotToDo: {
      en: ['Never share OTP with anyone — even bank staff', 'Never tap SMS KYC links'],
      gu: ['ક્યારેય કોઈને OTP ન આપો', 'SMS માં આવેલી KYC લિંક ક્યારેય ન ખોલો'],
      hi: ['किसी को भी OTP न बताएं', 'SMS में आए KYC लिंक पर कभी क्लिक न करें'],
    },
  },
  {
    id: 'courier-parcel',
    accent: 'gold',
    iconKey: 'package',
    title: {
      en: 'Courier Parcel Scams',
      gu: 'કુરિયર પાર્સલ સ્કેમ',
      hi: 'कूरियर पार्सल स्कैम',
    },
    explanation: {
      en: 'Callers impersonate FedEx, DHL, or BlueDart claiming a parcel in your name contains illegal items or drugs and ask you to pay customs clearance fees.',
      gu: 'કૉલ કરનાર FedEx કે DHL ના નામે કહે છે કે તમારા નામે આવેલા પાર્સલમાં ગેરકાયદે સામાન કે ડ્રગ્સ છે અને કસ્ટમ ફી ભરવાનું કહે છે.',
      hi: 'कॉल करने वाले FedEx या DHL के नाम पर कहते हैं कि आपके नाम के पार्सल में अवैध सामान या ड्रग्स हैं और कस्टम फीस मांगते हैं।',
    },
    exampleMessage: {
      en: '"Your FedEx parcel to Mumbai has illegal passports and drugs. Pay ₹45,000 customs penalty or police will arrive."',
      gu: '"તમારા પાર્સલમાં ગેરકાયદે પાસપોર્ટ અને ડ્રગ્સ મળ્યા છે. તરત ₹૪૫,૦૦૦ દંડ ભરો નહીં તો પોલીસ આવશે."',
      hi: '"आपके पार्सल में अवैध पासपोर्ट और ड्रग्स मिले हैं। तुरंत ₹45,000 जुर्माना भरें वरना पुलिस आएगी।"',
    },
    warningSigns: {
      en: ['Claims about a parcel you never sent', 'Immediate transfer to "Customs officer"', 'Automated IVR pressing 1 for courier support'],
      gu: ['તમે ક્યારેય ન મોકલેલા પાર્સલની વાત', 'તરત કસ્ટમ ફી ભરવાનું દબાણ'],
      hi: ['ऐसे पार्सल का दावा जो आपने कभी नहीं भेजा', 'तुरंत कस्टम जुर्माना भरने का दबाव'],
    },
    whatToDo: {
      en: ['Hang up immediately', 'Check with family if anyone ordered a parcel'],
      gu: ['ફોન તરત કાપી નાખો', 'પરિવારને પૂછો કે કોઈએ પાર્સલ મંગાવ્યું હતું કે નહીં'],
      hi: ['तुरंत फोन काट दें', 'परिवार से पूछें कि क्या किसी ने कोई पार्सल मंगवाया था'],
    },
    whatNotToDo: {
      en: ['Do not press numbers on automated threat calls', 'Never pay customs fines over UPI'],
      gu: ['આવા કૉલમાં કોઈ બટન ન દબાવો', 'UPI દ્વારા ક્યારેય કસ્ટમ દંડ ન ભરો'],
      hi: ['स्वचालित धमकी वाले कॉल में कोई नंबर न दबाएं', 'UPI से कोई कस्टम जुर्माना न दें'],
    },
  },
  {
    id: 'fake-police',
    accent: 'coral',
    iconKey: 'shield_alert',
    title: {
      en: 'Fake Police Calls',
      gu: 'નકલી પોલીસ કૉલ',
      hi: 'नकली पुलिस कॉल',
    },
    explanation: {
      en: 'Scammers pretend a police station has detained your son, daughter, or grandchild and demand urgent bail or settlement money to release them.',
      gu: 'ઠગ લોકો નકલી પોલીસ બનીને કહે છે કે તમારા દીકરા કે પૌત્રને પકડવામાં આવ્યા છે અને છોડાવવા માટે તરત પૈસા માંગે છે.',
      hi: 'ठग नकली पुलिस बनकर कहते हैं कि आपके बेटे या पोते को थाने में पकड़ा गया है और छोड़ने के लिए तुरंत पैसे मांगते हैं।',
    },
    exampleMessage: {
      en: '"Your son was caught in an accident case. Send ₹30,000 via UPI right now so we do not register an FIR."',
      gu: '"તમારા દીકરાનો અકસ્માત કેસ થયો છે. FIR ન નોંધવી હોય તો તરત ₹૩૦,૦૦૦ મોકલો."',
      hi: '"आपके बेटे को केस में पकड़ा है। FIR से बचाने के लिए तुरंत ₹30,000 UPI करें।"',
    },
    warningSigns: {
      en: ['Background crying sound used to panic you', 'Refusal to let you call your family directly', 'Demand for instant UPI payment'],
      gu: ['ગભરાવવા માટે પાછળથી રડવાનો અવાજ', 'પરિવાર સાથે સીધી વાત ન કરવા દેવી'],
      hi: ['डराने के लिए पीछे से रोने की आवाज़', 'परिवार को सीधे कॉल करने से रोकना'],
    },
    whatToDo: {
      en: ['Hang up and call your family member on their saved number', 'Breathe calmly and verify before acting'],
      gu: ['ફોન મૂકી તમારા પરિવારજનના સાચવેલા નંબર પર સીધો કૉલ કરો', 'શાંતિથી ખાતરી કરો'],
      hi: ['कॉल काटकर अपने परिवारजन के सेव किए हुए नंबर पर सीधे कॉल करें', 'पहले शांत होकर पुष्टि करें'],
    },
    whatNotToDo: {
      en: ['Do not send money in panic', 'Do not trust caller ID display names'],
      gu: ['ગભરાટમાં ક્યારેય પૈસા ન મોકલો', 'અજાણ્યા કૉલર આઈડી પર વિશ્વાસ ન કરો'],
      hi: ['घबराहट में कभी पैसे न भेजें', 'अजनबी कॉलर आईडी पर भरोसा न करें'],
    },
  },
  {
    id: 'upi-fraud',
    accent: 'aqua',
    iconKey: 'qr',
    title: {
      en: 'UPI Payment Fraud',
      gu: 'UPI પેમેન્ટ છેતરપિંડી',
      hi: 'UPI पेमेंट धोखाधड़ी',
    },
    explanation: {
      en: 'Fraudsters send a "Collect Request" or QR code claiming you will RECEIVE money, when entering your UPI PIN actually SENDS money out of your account.',
      gu: 'ઠગ લોકો તમને પૈસા મળશે તેમ કહી QR કોડ કે Collect Request મોકલે છે — યાદ રાખો, UPI PIN નાખવાથી પૈસા કપાય છે, આવતા નથી.',
      hi: 'ठग आपको पैसे मिलने का झांसा देकर QR कोड या Collect Request भेजते हैं — याद रखें, UPI PIN डालने से पैसे कटते हैं, आते नहीं।',
    },
    exampleMessage: {
      en: '"Scan this QR code and enter your UPI PIN to receive ₹8,000 pension cashback."',
      gu: '"₹૮,૦૦૦ પેન્શન કેશબેક મેળવવા આ QR કોડ સ્કેન કરી તમારો UPI PIN નાખો."',
      hi: '"₹8,000 पेंशन कैशबैक पाने के लिए यह QR कोड स्कैन करें और अपना UPI PIN डालें।"',
    },
    warningSigns: {
      en: ['Asking for UPI PIN to RECEIVE money', 'Unexpected cashback or refund QR codes', 'Collect payment popup on PhonePe/GPay'],
      gu: ['પૈસા મેળવવા માટે UPI PIN માંગવો', 'અજાણ્યો કેશબેક QR કોડ'],
      hi: ['पैसे लेने के लिए UPI PIN मांगना', 'अनजान कैशबैक QR कोड'],
    },
    whatToDo: {
      en: ['Decline unknown UPI collect requests', 'Remember: receiving money NEVER needs a PIN'],
      gu: ['અજાણી UPI રિક્વેસ્ટ તરત Decline કરો', 'યાદ રાખો: પૈસા મેળવવા ક્યારેય PIN નથી લાગતો'],
      hi: ['अनजान UPI रिक्वेस्ट तुरंत रद्द करें', 'याद रखें: पैसे पाने के लिए कभी PIN नहीं लगता'],
    },
    whatNotToDo: {
      en: ['Never enter your UPI PIN to receive funds', 'Never scan unknown QR codes from WhatsApp'],
      gu: ['પૈસા લેવા માટે ક્યારેય UPI PIN ન નાખો', 'અજાણ્યો QR કોડ સ્કેન ન કરો'],
      hi: ['पैसे लेने के लिए कभी UPI PIN न डालें', 'WhatsApp पर आए अनजान QR स्कैन न करें'],
    },
  },
  {
    id: 'investment-scam',
    accent: 'gold',
    iconKey: 'trending',
    title: {
      en: 'Investment & Task Scams',
      gu: 'રોકાણ અને ટાસ્ક સ્કેમ',
    hi: 'निवेश और टास्क स्कैम',
    },
    explanation: {
      en: 'Groups on WhatsApp or Telegram promise guaranteed high stock returns or easy daily income for liking videos, then trap you into depositing larger sums.',
      gu: 'WhatsApp કે Telegram ગ્રુપમાં શેરબજારમાં ડબલ વળતર કે વીડિયો લાઈક કરવાના નામે નાના પૈસા આપી મોટી રકમ ફસાવવામાં આવે છે.',
      hi: 'WhatsApp या Telegram ग्रुप में दोगुने मुनाफे या वीडियो लाइक करने के नाम पर पहले छोटे पैसे देकर बाद में बड़ी रकम ठगी जाती है।',
    },
    exampleMessage: {
      en: '"Join our VIP stock group for 300% guaranteed returns, or earn ₹5,000/day liking YouTube videos."',
      gu: '"અમારા VIP ગ્રુપમાં જોડાઓ અને ૩૦૦% ગેરંટીડ નફો મેળવો, અથવા દરરોજ ₹૫,૦૦૦ કમાઓ."',
      hi: '"हमारे VIP स्टॉक ग्रुप से जुड़ें और 300% पक्का मुनाफा पाएं या रोज़ ₹5,000 कमाएं।"',
    },
    warningSigns: {
      en: ['Guaranteed or doubled returns', 'Asking for upfront "security deposit"', 'Unknown Telegram/WhatsApp groups'],
      gu: ['પૈસા ડબલ કરવાની ગેરંટી', 'અગાઉ ડિપોઝિટ કે ફી માંગવી'],
      hi: ['पैसे दोगुने होने की गारंटी', 'पहले सिक्योरिटी फीस या डिपॉजिट मांगना'],
    },
    whatToDo: {
      en: ['Consult your bank or trusted family before investing', 'Exit suspicious Telegram/WhatsApp investment groups'],
      gu: ['રોકાણ કરતા પહેલા બેંક કે પરિવારની સલાહ લો', 'શંકાસ્પદ ગ્રુપ તરત છોડી દો'],
      hi: ['निवेश से पहले बैंक या परिवार से सलाह लें', 'संदिग्ध निवेश ग्रुप तुरंत छोड़ दें'],
    },
    whatNotToDo: {
      en: ['Do not trust screenshots of fake profits', 'Never pay advance fees to withdraw earnings'],
      gu: ['નકલી નફાના સ્ક્રીનશોટ પર વિશ્વાસ ન કરો', 'પૈસા ઉપાડવા માટે ક્યારેય ફી ન ભરો'],
      hi: ['नकली मुनाफे के स्क्रीनशॉट पर भरोसा न करें', 'कमाई निकालने के लिए कोई फीस न भरें'],
    },
  },
  {
    id: 'lottery-scam',
    accent: 'emerald',
    iconKey: 'gift',
    title: {
      en: 'Lottery & Prize Scams',
      gu: 'લોટરી અને ઇનામ સ્કેમ',
      hi: 'लॉटरी और इनाम स्कैम',
    },
    explanation: {
      en: 'Messages claim you won ₹25 Lakhs in KBC or a lucky draw, and ask you to pay "processing tax" or "registration fee" before receiving the prize.',
      gu: 'મેસેજમાં કહેવામાં આવે છે કે તમને KBC માં ₹૨૫ લાખની લોટરી લાગી છે અને ઇનામ મેળવવા પહેલા ટેક્સ કે ફી ભરવાનું કહે છે.',
      hi: 'मैसेज में कहा जाता है कि आपकी ₹25 लाख की KBC लॉटरी लगी है और इनाम पाने के लिए पहले टैक्स या प्रोसेसिंग फीस मांगी जाती है।',
    },
    exampleMessage: {
      en: '"Congratulations! Your WhatsApp number won ₹25,00,000 KBC Lottery. Deposit ₹15,000 tax to claim."',
      gu: '"અભિનંદન! તમારા નંબર પર ₹૨૫ લાખની KBC લોટરી લાગી છે. ઇનામ માટે ₹૧૫,૦૦૦ ટેક્સ ભરો."',
      hi: '"बधाई हो! आपके नंबर पर ₹25 लाख की KBC लॉटरी लगी है। पाने के लिए ₹15,000 टैक्स जमा करें।"',
    },
    warningSigns: {
      en: ['Prize for a contest you never entered', 'Demanding tax or fee upfront', 'Fake certificates with celebrity photos'],
      gu: ['ક્યારેય ભાગ ન લીધેલી સ્પર્ધાનું ઇનામ', 'અગાઉથી ટેક્સ કે ફીની માંગણી'],
      hi: ['बिना किसी प्रतियोगिता में भाग लिए इनाम मिलना', 'पहले से टैक्स या फीस मांगना'],
    },
    whatToDo: {
      en: ['Delete and block the WhatsApp number', 'Remember real prizes never ask for advance fees'],
      gu: ['આવો મેસેજ ડિલીટ કરી નંબર બ્લોક કરો', 'સાચા ઇનામમાં અગાઉથી પૈસા ભરવાના હોતા નથી'],
      hi: ['मैसेज डिलीट करें और नंबर ब्लॉक करें', 'असली इनाम में कभी पहले पैसे नहीं मांगे जाते'],
    },
    whatNotToDo: {
      en: ['Never share Aadhaar/bank details for lottery claims', 'Do not pay "GST or processing charges"'],
      gu: ['લોટરી માટે આધાર કે બેંક વિગતો ન આપો', 'કોઈ પ્રોસેસિંગ ચાર્જ ન ભરો'],
      hi: ['लॉटरी के लिए आधार या बैंक जानकारी न दें', 'कोई GST या प्रोसेसिंग फीस न भरें'],
    },
  },
  {
    id: 'fake-support',
    accent: 'aqua',
    iconKey: 'headphones',
    title: {
      en: 'Fake Customer Support',
      gu: 'નકલી કસ્ટમર સપોર્ટ',
      hi: 'नकली कस्टमर सपोर्ट',
    },
    explanation: {
      en: 'Fake helpline numbers found on Google Search trick you into installing screen-sharing apps like AnyDesk or QuickSupport, letting scammers control your phone.',
      gu: 'Google પરથી મળેલા નકલી કસ્ટમર કેર નંબર પર કૉલ કરવાથી તેઓ AnyDesk કે QuickSupport જેવી એપ ડાઉનલોડ કરાવી તમારો ફોન હેક કરે છે.',
      hi: 'Google सर्च पर मिले नकली कस्टमर केयर नंबर आपको AnyDesk या QuickSupport जैसे ऐप इंस्टॉल करने को कहते हैं ताकि वे आपका फोन कंट्रोल कर सकें।',
    },
    exampleMessage: {
      en: '"Install AnyDesk from Play Store and tell me the 9-digit code so we can process your refund."',
      gu: '"રિફંડ મેળવવા Play Store માંથી AnyDesk એપ ડાઉનલોડ કરી ૯ અંકનો કોડ જણાવો."',
      hi: '"रिफंड पाने के लिए Play Store से AnyDesk ऐप डाउनलोड करें और 9 अंकों का कोड बताएं।"',
    },
    warningSigns: {
      en: ['Asking to install AnyDesk, TeamViewer, or APK files', 'Helpline numbers found in random Google ads', 'Asking to share 9-digit screen code'],
      gu: ['AnyDesk, TeamViewer કે APK એપ ડાઉનલોડ કરાવવી', 'સ્ક્રીન શેર કોડ પૂછવો'],
      hi: ['AnyDesk, TeamViewer या APK फाइल डालने को कहना', '9 अंकों का स्क्रीन कोड मांगना'],
    },
    whatToDo: {
      en: ['Only use official numbers inside your bank or service app', 'Uninstall remote access apps immediately if installed'],
      gu: ['માત્ર સત્તાવાર એપ કે બિલ પરના નંબરનો ઉપયોગ કરો', 'જો એપ ડાઉનલોડ થઈ ગઈ હોય તો તરત અનઇન્સ્ટોલ કરો'],
      hi: ['केवल आधिकारिक ऐप या बिल पर लिखे नंबर का उपयोग करें', 'अगर कोई रिमोट ऐप डाल लिया है तो तुरंत हटा दें'],
    },
    whatNotToDo: {
      en: ['Never install screen-sharing apps for strangers', 'Never open banking apps while someone watches your screen'],
      gu: ['અજાણ્યા વ્યક્તિના કહેવાથી સ્ક્રીન શેરિંગ એપ ન નાખો', 'કોઈની સામે બેંક એપ ન ખોલો'],
      hi: ['अजनबी के कहने पर स्क्रीन शेयरिंग ऐप न डालें', 'स्क्रीन शेयर रहते हुए बैंकिंग ऐप न खोलें'],
    },
  },
];
