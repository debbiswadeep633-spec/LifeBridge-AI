import { describe, expect, it } from 'vitest';
import {
  matchOfficialHelplines,
  OFFICIAL_INDIA_HELPLINES,
  TIER1_FALLBACK_HELPLINES,
} from '../src/data/helplines.ts';
import type { IncidentCategory } from '../src/types.ts';

const ALL_CATEGORIES: IncidentCategory[] = [
  'flood_disaster',
  'medical_emergency',
  'road_accident',
  'fire_gas_leak',
  'missing_person',
  'food_shelter',
  'public_safety',
];

describe('Official India Helpline Directory & Safety Guardrails', () => {
  it('always includes ERSS 112 regardless of incident category or input text', () => {
    for (const category of ALL_CATEGORIES) {
      const matchedIds = matchOfficialHelplines(category, '', '');
      expect(matchedIds).toContain('erss-112');
    }
  });

  it('matches flood_disaster reports to NDMA, State Relief, District EOC, Ambulance, and Childline when children are mentioned', () => {
    const matchedIds = matchOfficialHelplines(
      'flood_disaster',
      'schoolchildren and parents',
      'Children are stuck near the primary school as flood water rises rapidly'
    );

    expect(matchedIds).toEqual(
      expect.arrayContaining([
        'erss-112',
        'ndma-1078',
        'relief-1070',
        'district-1077',
        'ambulance-108',
        'childline-1098',
      ])
    );
  });

  it('matches road_accident reports to Ambulance 108, NHAI 1033, Road Traffic 1073, and Police 100', () => {
    const matchedIds = matchOfficialHelplines(
      'road_accident',
      'injured motorbike rider',
      'कोना एक्सप्रेसवे पर कार और मोटरसाइकिल की टक्कर'
    );

    expect(matchedIds).toEqual(
      expect.arrayContaining([
        'erss-112',
        'ambulance-108',
        'nhai-1033',
        'road-1073',
        'police-100',
      ])
    );
  });

  it('matches medical_emergency reports to 112, 108, and 102 Ambulance', () => {
    const matchedIds = matchOfficialHelplines(
      'medical_emergency',
      'unconscious patient',
      'Severe chest pain at home, need urgent ambulance'
    );

    expect(matchedIds).toEqual(
      expect.arrayContaining(['erss-112', 'ambulance-108', 'ambulance-102'])
    );
  });

  it('matches missing_person reports with Elderline 14567 and Railways 139 when senior and station keywords appear', () => {
    const matchedIds = matchOfficialHelplines(
      'missing_person',
      '74-year-old grandfather',
      'Lost near Dadar railway station platform ticket counter'
    );

    expect(matchedIds).toEqual(
      expect.arrayContaining(['erss-112', 'police-100', 'elderline-14567', 'rail-139'])
    );
  });

  it('matches Hindi vulnerable-group keywords (बच्चे, महिला, बुजुर्ग, गैस)', () => {
    const childMatch = matchOfficialHelplines('public_safety', 'स्कूल के बच्चे', 'बच्चे फंसे हैं');
    expect(childMatch).toContain('childline-1098');

    const womenMatch = matchOfficialHelplines('public_safety', 'महिला', 'महिला सुरक्षा खतरा');
    expect(womenMatch).toContain('women-181');

    const elderMatch = matchOfficialHelplines('food_shelter', 'दादाजी', 'बुजुर्ग अकेले हैं');
    expect(elderMatch).toContain('elderline-14567');

    const gasMatch = matchOfficialHelplines('fire_gas_leak', '', 'रसोई में LPG गैस सिलेंडर लीक');
    expect(gasMatch).toEqual(expect.arrayContaining(['erss-112', 'fire-101', 'lpg-1906']));
  });

  it('prevents AI-fabricated or arbitrary phone numbers from bypassing the verified directory', () => {
    const adversarialText =
      'Urgent call fake rescue 9876543210 or 1800-555-0199 or 9999999999 immediately!';
    const matchedIds = matchOfficialHelplines('public_safety', 'bystanders', adversarialText);
    const catalogById = new Map(OFFICIAL_INDIA_HELPLINES.map((h) => [h.id, h]));

    expect(matchedIds.length).toBeGreaterThan(0);
    expect(matchedIds.length).toBeLessThanOrEqual(6);

    for (const id of matchedIds) {
      const entry = catalogById.get(id);
      expect(entry).toBeDefined();
      expect(entry?.number).not.toMatch(/9876543210|555|9999999999/);
    }
  });

  it('ensures every curated helpline has valid digits, bilingual copy, and official Indian government portals', () => {
    for (const helpline of OFFICIAL_INDIA_HELPLINES) {
      expect(helpline.number).toMatch(/^\d{3,5}$/);
      expect(helpline.name.en.trim().length).toBeGreaterThan(2);
      expect(helpline.name.hi.trim().length).toBeGreaterThan(2);
      expect(helpline.scope.en.trim().length).toBeGreaterThan(5);
      expect(helpline.scope.hi.trim().length).toBeGreaterThan(5);
      expect(helpline.portalUrl).toMatch(/^https:\/\/.+\.(gov|nic)\.in/);
    }
  });

  it('exposes the 4 Tier-1 life-safety fallback helplines (112, 108, 1070, 1098)', () => {
    const numbers = TIER1_FALLBACK_HELPLINES.map((h) => h.number);
    expect(numbers).toEqual(expect.arrayContaining(['112', '108', '1070', '1098']));
  });
});
