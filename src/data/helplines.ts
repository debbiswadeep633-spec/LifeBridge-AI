import type { IncidentCategory, OfficialHelpline } from '../types.ts';

export const OFFICIAL_INDIA_HELPLINES: OfficialHelpline[] = [
  {
    id: 'erss-112',
    number: '112',
    name: {
      en: 'ERSS Unified National Emergency',
      hi: 'ERSS एकीकृत राष्ट्रीय आपातकालीन सेवा',
    },
    scope: {
      en: 'All-in-one Police, Fire, Ambulance & Rescue dispatch (works even without SIM balance)',
      hi: 'पुलिस, अग्निशमन, एम्बुलेंस और बचाव के लिए एकीकृत 24/7 नंबर',
    },
    categories: [
      'flood_disaster',
      'medical_emergency',
      'road_accident',
      'fire_gas_leak',
      'missing_person',
      'food_shelter',
      'public_safety',
    ],
    portalUrl: 'https://112.gov.in',
    portalLabel: '112.gov.in',
    availability: { en: '24/7 Pan-India', hi: '24/7 पूरे भारत में' },
    tier1Fallback: true,
  },
  {
    id: 'ambulance-108',
    number: '108',
    name: {
      en: 'Emergency Ambulance & Disaster Response',
      hi: 'आपातकालीन एम्बुलेंस और आपदा सहायता',
    },
    scope: {
      en: 'Rapid medical emergency transport, trauma, and disaster health response across Indian states',
      hi: 'गंभीर चिकित्सा आपातकाल, दुर्घटना और आपदा स्वास्थ्य परिवहन',
    },
    categories: ['medical_emergency', 'road_accident', 'flood_disaster', 'fire_gas_leak'],
    portalUrl: 'https://nhm.gov.in',
    portalLabel: 'nhm.gov.in',
    availability: { en: '24/7 Toll-Free', hi: '24/7 टोल-फ्री' },
    tier1Fallback: true,
  },
  {
    id: 'ndma-1078',
    number: '1078',
    name: {
      en: 'NDMA National Disaster Control Room',
      hi: 'NDMA राष्ट्रीय आपदा प्रबंधन नियंत्रण कक्ष',
    },
    scope: {
      en: 'Floods, cyclones, earthquakes, landslides, and severe weather disaster coordination',
      hi: 'बाढ़, चक्रवात, भूकंप, भूस्खलन और गंभीर प्राकृतिक आपदा समन्वय',
    },
    categories: ['flood_disaster'],
    portalUrl: 'https://ndma.gov.in',
    portalLabel: 'ndma.gov.in',
    availability: { en: '24/7 Control Room', hi: '24/7 नियंत्रण कक्ष' },
  },
  {
    id: 'relief-1070',
    number: '1070',
    name: {
      en: 'State Relief Commissioner / Natural Calamity',
      hi: 'राज्य राहत आयुक्त / प्राकृतिक आपदा हेल्पलाइन',
    },
    scope: {
      en: 'State-level emergency relief, evacuation shelters, food packets, and flood rescue',
      hi: 'राज्य स्तरीय आपातकालीन राहत, आश्रय शिविर और बाढ़ बचाव',
    },
    categories: ['flood_disaster', 'food_shelter'],
    portalUrl: 'https://ndma.gov.in',
    portalLabel: 'ndma.gov.in',
    availability: { en: '24/7 State EOC', hi: '24/7 राज्य नियंत्रण कक्ष' },
    tier1Fallback: true,
  },
  {
    id: 'district-1077',
    number: '1077',
    name: {
      en: 'District Emergency Control Room',
      hi: 'जिला आपातकालीन नियंत्रण कक्ष',
    },
    scope: {
      en: 'District Collector / Magistrate emergency cell for local flood drainage, shelters, and relief',
      hi: 'स्थानीय बाढ़ निकासी, राहत शिविर और जिला प्रशासन सहायता',
    },
    categories: ['flood_disaster', 'food_shelter', 'public_safety'],
    portalUrl: 'https://ndma.gov.in',
    portalLabel: 'ndma.gov.in',
    availability: { en: '24/7 District EOC', hi: '24/7 जिला नियंत्रण कक्ष' },
  },
  {
    id: 'childline-1098',
    number: '1098',
    name: {
      en: 'Child Helpline (CHILDLINE India)',
      hi: 'चाइल्ड हेल्पलाइन (1098)',
    },
    scope: {
      en: 'Emergency assistance for stranded, missing, or at-risk children',
      hi: 'संकट में फंसे, लापता या असुरक्षित बच्चों के लिए तुरंत सहायता',
    },
    categories: ['missing_person', 'flood_disaster', 'food_shelter', 'public_safety'],
    portalUrl: 'https://wcd.nic.in',
    portalLabel: 'wcd.nic.in',
    availability: { en: '24/7 Toll-Free', hi: '24/7 टोल-फ्री' },
    tier1Fallback: true,
  },
  {
    id: 'police-100',
    number: '100',
    name: {
      en: 'Police Emergency Dispatch',
      hi: 'पुलिस आपातकालीन सेवा',
    },
    scope: {
      en: 'Public safety threats, missing persons reports, crowd safety, and traffic control',
      hi: 'जन सुरक्षा, लापता व्यक्ति की रिपोर्ट और ट्रैफिक नियंत्रण',
    },
    categories: ['public_safety', 'missing_person', 'road_accident'],
    portalUrl: 'https://112.gov.in',
    portalLabel: '112.gov.in',
    availability: { en: '24/7 Pan-India', hi: '24/7 पूरे भारत में' },
  },
  {
    id: 'fire-101',
    number: '101',
    name: {
      en: 'Fire & Rescue Services',
      hi: 'अग्निशमन एवं बचाव सेवा',
    },
    scope: {
      en: 'Building fires, electrical short-circuits, trapped vehicles, and technical rescue',
      hi: 'आग, बिजली का शॉर्ट-सर्किट और फंसे लोगों के बचाव के लिए',
    },
    categories: ['fire_gas_leak', 'road_accident', 'flood_disaster'],
    portalUrl: 'https://112.gov.in',
    portalLabel: '112.gov.in',
    availability: { en: '24/7 Pan-India', hi: '24/7 पूरे भारत में' },
  },
  {
    id: 'ambulance-102',
    number: '102',
    name: {
      en: 'Medical Ambulance Service',
      hi: 'चिकित्सा एम्बुलेंस सेवा',
    },
    scope: {
      en: 'Free government ambulance transport for patients, pregnant women, and infants',
      hi: 'मरीजों, गर्भवती महिलाओं और शिशुओं के लिए निशुल्क सरकारी एम्बुलेंस',
    },
    categories: ['medical_emergency'],
    portalUrl: 'https://nhm.gov.in',
    portalLabel: 'nhm.gov.in',
    availability: { en: '24/7 Toll-Free', hi: '24/7 टोल-फ्री' },
  },
  {
    id: 'nhai-1033',
    number: '1033',
    name: {
      en: 'NHAI National Highway Emergency',
      hi: 'NHAI राष्ट्रीय राजमार्ग आपातकालीन सेवा',
    },
    scope: {
      en: '24/7 ambulance, crane, and patrol support for accidents on Indian National Highways',
      hi: 'राष्ट्रीय राजमार्ग दुर्घटनाओं के लिए एम्बुलेंस, क्रेन और गश्ती सहायता',
    },
    categories: ['road_accident'],
    portalUrl: 'https://nhai.gov.in',
    portalLabel: 'nhai.gov.in',
    availability: { en: '24/7 Highways', hi: '24/7 राष्ट्रीय राजमार्ग' },
  },
  {
    id: 'road-1073',
    number: '1073',
    name: {
      en: 'Road Accident & Traffic Emergency',
      hi: 'सड़क दुर्घटना एवं यातायात आपातकालीन सेवा',
    },
    scope: {
      en: 'Urban and state road collision response and traffic clearance',
      hi: 'शहरी और राज्य सड़कों पर दुर्घटना सहायता और यातायात प्रबंधन',
    },
    categories: ['road_accident'],
    portalUrl: 'https://morth.nic.in',
    portalLabel: 'morth.nic.in',
    availability: { en: '24/7 Toll-Free', hi: '24/7 टोल-फ्री' },
  },
  {
    id: 'women-181',
    number: '181',
    name: {
      en: 'Women Helpline (24/7 Distress & Shelter)',
      hi: 'महिला हेल्पलाइन (181)',
    },
    scope: {
      en: 'Emergency response, safety intervention, and shelter referral for women in distress',
      hi: 'संकट में महिलाओं के लिए 24/7 सुरक्षा और आश्रय सहायता',
    },
    categories: ['public_safety', 'missing_person', 'food_shelter'],
    portalUrl: 'https://wcd.nic.in',
    portalLabel: 'wcd.nic.in',
    availability: { en: '24/7 Pan-India', hi: '24/7 पूरे भारत में' },
  },
  {
    id: 'elderline-14567',
    number: '14567',
    name: {
      en: 'Elderline (National Senior Citizen Helpline)',
      hi: 'एल्डरलाइन (राष्ट्रीय वरिष्ठ नागरिक हेल्पलाइन)',
    },
    scope: {
      en: 'Rescue, medical guidance, and shelter support for stranded or missing senior citizens',
      hi: 'फंसे या लापता वरिष्ठ नागरिकों के लिए बचाव, चिकित्सा और सहायता',
    },
    categories: ['missing_person', 'medical_emergency', 'food_shelter'],
    portalUrl: 'https://socialjustice.gov.in',
    portalLabel: 'socialjustice.gov.in',
    availability: { en: '8 AM – 8 PM Daily', hi: 'प्रतिदिन सुबह 8 – रात 8' },
  },
  {
    id: 'lpg-1906',
    number: '1906',
    name: {
      en: 'LPG Gas Leak Emergency Helpline',
      hi: 'LPG गैस रिसाव आपातकालीन हेल्पलाइन',
    },
    scope: {
      en: '24/7 emergency technician dispatch for domestic or commercial LPG cylinder leaks',
      hi: 'घरेलू या वाणिज्यिक गैस रिसाव के लिए 24/7 आपातकालीन सहायता',
    },
    categories: ['fire_gas_leak'],
    portalUrl: 'https://mopng.gov.in',
    portalLabel: 'mopng.gov.in',
    availability: { en: '24/7 Pan-India', hi: '24/7 पूरे भारत में' },
  },
  {
    id: 'rail-139',
    number: '139',
    name: {
      en: 'Indian Railways Security & Medical Aid',
      hi: 'भारतीय रेल सुरक्षा एवं चिकित्सा सहायता',
    },
    scope: {
      en: 'RPF security, missing passenger alerts, and medical aid at railway stations and trains',
      hi: 'रेलवे स्टेशनों और ट्रेनों में RPF सुरक्षा, लापता यात्री और चिकित्सा सहायता',
    },
    categories: ['missing_person', 'medical_emergency', 'public_safety'],
    portalUrl: 'https://railmadad.indianrailways.gov.in',
    portalLabel: 'railmadad.indianrailways.gov.in',
    availability: { en: '24/7 Pan-India', hi: '24/7 पूरे भारत में' },
  },
];

export const TIER1_FALLBACK_HELPLINES = OFFICIAL_INDIA_HELPLINES.filter(
  (h) => h.tier1Fallback
);

export function matchOfficialHelplines(
  category: IncidentCategory,
  affectedGroupsText: string,
  fullText: string
): string[] {
  const combined = `${affectedGroupsText} ${fullText}`.toLowerCase();
  const ids = new Set<string>(['erss-112']);

  if (category === 'flood_disaster') {
    ids.add('ndma-1078');
    ids.add('relief-1070');
    ids.add('district-1077');
    ids.add('ambulance-108');
  } else if (category === 'medical_emergency') {
    ids.add('ambulance-108');
    ids.add('ambulance-102');
  } else if (category === 'road_accident') {
    ids.add('ambulance-108');
    ids.add('nhai-1033');
    ids.add('road-1073');
    ids.add('police-100');
  } else if (category === 'fire_gas_leak') {
    ids.add('fire-101');
    ids.add('ambulance-108');
    if (/(lpg|gas|cylinder|गैस|सिलेंडर)/i.test(combined)) {
      ids.add('lpg-1906');
    }
  } else if (category === 'missing_person') {
    ids.add('police-100');
  } else if (category === 'food_shelter') {
    ids.add('relief-1070');
    ids.add('district-1077');
  } else if (category === 'public_safety') {
    ids.add('police-100');
  }

  if (/(child|children|school|kid|student|बच्च|स्कूल|छात्र)/i.test(combined)) {
    ids.add('childline-1098');
  }
  if (/(elder|senior|grandfather|grandmother|बुजुर्ग|दादा|दादी|वृद्ध)/i.test(combined)) {
    ids.add('elderline-14567');
  }
  if (/(woman|women|girl|lady|महिला|लड़की)/i.test(combined)) {
    ids.add('women-181');
  }
  if (/(train|railway|station|platform|रेल|स्टेशन|प्लेटफॉर्म)/i.test(combined)) {
    ids.add('rail-139');
  }
  if (/(fire|short circuit|electric|spark|आग|बिजली)/i.test(combined)) {
    ids.add('fire-101');
  }

  return Array.from(ids).slice(0, 6);
}
