import { BodyId } from './planetsData';

export interface CelestialPreset {
  id: string;
  label: string;
  dateLabel: string;
  isoDate: string | null; // null = Live Now
  description: string;
  focusBody?: BodyId;
}

export const CELESTIAL_PRESETS: CelestialPreset[] = [
  {
    id: 'live',
    label: 'Live Now',
    dateLabel: 'Real-Time UTC',
    isoDate: null,
    description: 'Exact current heliocentric positions of the Sun and all eight planets.',
    focusBody: 'sun',
  },
  {
    id: 'voyager2',
    label: 'Voyager 2 Grand Tour',
    dateLabel: 'Aug 20, 1977',
    isoDate: '1977-08-20T14:29:00Z',
    description: 'Rare 175-year outer-planet geometric alignment enabling a single-spacecraft Grand Tour.',
    focusBody: 'jupiter',
  },
  {
    id: 'great-conjunction',
    label: 'Great Conjunction',
    dateLabel: 'Dec 21, 2020',
    isoDate: '2020-12-21T18:22:00Z',
    description: 'Jupiter and Saturn aligned within 0.1° as seen from Earth — closest since 1623.',
    focusBody: 'saturn',
  },
  {
    id: 'eclipse-2024',
    label: 'Total Solar Eclipse',
    dateLabel: 'Apr 8, 2024',
    isoDate: '2024-04-08T18:17:00Z',
    description: 'Earth, Moon, and Sun in exact syzygy during the Great North American Total Solar Eclipse.',
    focusBody: 'earth',
  },
  {
    id: 'parade-2025',
    label: 'Seven-Planet Parade',
    dateLabel: 'Feb 28, 2025',
    isoDate: '2025-02-28T23:00:00Z',
    description: 'All seven other planets sweeping across the same side of the Solar System.',
    focusBody: 'sun',
  },
  {
    id: 'alignment-2040',
    label: '2040 Grand Alignment',
    dateLabel: 'Sep 8, 2040',
    isoDate: '2040-09-08T19:30:00Z',
    description: 'Tight heliocentric clustering of Mercury, Venus, Mars, Jupiter, and Saturn.',
    focusBody: 'sun',
  },
];
