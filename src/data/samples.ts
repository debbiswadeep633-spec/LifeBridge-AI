import type { SampleScenario } from '../types.ts';

export const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: 'sample-flood-school',
    label: {
      en: 'Flooded School Street (EN)',
      hi: 'स्कूल के पास बाढ़ (अंग्रेज़ी)',
    },
    tagline: {
      en: 'Rising monsoon water, stranded students & unverified substation rumour',
      hi: 'बढ़ता पानी, फंसे छात्र और अपुष्ट बिजली अफवाह',
    },
    category: 'flood_disaster',
    location: 'Andheri West, Mumbai, Maharashtra',
    coordinates: { lat: 19.1364, lng: 72.8296 },
    text: "Children are stuck near St. Xavier's Primary School, roads are blocked and water levels are rising rapidly. Auto-rickshaws have stalled in knee-deep water. Someone just forwarded a WhatsApp message saying the nearby power substation exploded and the whole road is electrified, though we haven't seen sparks ourselves.",
    imagePath: '/samples/flooded-school-street.jpg',
    imageName: 'flooded-school-street.jpg',
  },
  {
    id: 'sample-highway-hindi',
    label: {
      en: 'Highway Accident (हिन्दी)',
      hi: 'हाईवे सड़क दुर्घटना (हिन्दी)',
    },
    tagline: {
      en: 'Rainy NH collision reported in Hindi with injured biker & traffic jam',
      hi: 'बारिश में राजमार्ग पर टक्कर, घायल बाइक सवार और जाम',
    },
    category: 'road_accident',
    location: 'NH-16 near Kona Expressway, Howrah, West Bengal',
    coordinates: { lat: 22.5858, lng: 88.3125 },
    text: 'कोना एक्सप्रेसवे पर भारी बारिश में एक सफेद कार और मोटरसाइकिल की टक्कर हो गई है। बाइक सवार को पैर और कंधे में चोट लगी है, वह होश में है लेकिन चल नहीं पा रहा। पीछे से गाड़ियां तेज रफ्तार में आ रही हैं और सड़क फिसलन भरी है। तुरंत एम्बुलेंस और ट्रैफिक पुलिस चाहिए।',
    imagePath: '/samples/highway-accident-rain.jpg',
    imageName: 'highway-accident-rain.jpg',
  },
  {
    id: 'sample-missing-station',
    label: {
      en: 'Missing Senior at Station (EN/Hinglish)',
      hi: 'स्टेशन पर लापता बुजुर्ग (हिंग्लिश)',
    },
    tagline: {
      en: 'Separated 74-year-old grandfather with conflicting train rumour',
      hi: '74 वर्षीय दादाजी भीड़ में बिछड़े और भ्रामक सूचना',
    },
    category: 'missing_person',
    location: 'Dadar Railway Station, Mumbai, Maharashtra',
    coordinates: { lat: 19.0178, lng: 72.8478 },
    text: 'My 74-year-old grandfather Ramesh Sharma got separated from us 25 minutes ago near the Unreserved Ticket Booking Counters outside Platforms 1-14 at Dadar station. He is wearing a light blue kurta, carries blood pressure medicine, and does not have his phone. A vendor randomly guessed he might have boarded the 2:30 Pune express, but we are not sure at all.',
    imagePath: '/samples/station-concourse-alert.jpg',
    imageName: 'station-concourse-alert.jpg',
  },
];
