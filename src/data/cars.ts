// Built-in car database.
//
// RULE: every number here was read from the linked source during research
// (manufacturer spec sheets / press kits). If a value could not be read from
// a reliable source it is `null`, and the app shows "—". Nothing is estimated.
// See DATA_AUDIT.md for the per-car verification table.
//
// Unit conversions: some official sheets (Porsche EU data) are metric only.
// Those values are converted with the helpers below so the original metric
// figure stays visible in the code.
//
// These specs are DISPLAY ONLY. No setup rule reads them.
//
// Factory cold tire pressures (factoryColdPsi) are the published door-placard /
// owner's-manual value for the OE tire size, linked to their own source. They can
// vary by tire size/trim, so the app always tells drivers to confirm their placard.

import type { CarSpec } from '../types'

const r1 = (n: number) => Math.round(n * 10) / 10
/** millimetres → inches, 1 decimal */
const mm = (v: number) => r1(v / 25.4)
/** kilograms → pounds, whole number */
const kg = (v: number) => Math.round(v * 2.20462)
/** kilowatts → mechanical horsepower, whole number */
const kw = (v: number) => Math.round(v / 0.745699872)
/** newton-metres → lb-ft, whole number */
const nm = (v: number) => Math.round(v * 0.737562149)
/** front axle weight / total weight → front %, 1 decimal */
const pct = (front: number, total: number) => r1((front / total) * 100)

const NONE = { front: null, rear: null }
const ALL_NULL = {
  curbWeightLb: null, frontWeightPct: null, drivetrain: null,
  lengthIn: null, widthIn: null, heightIn: null, wheelbaseIn: null,
  frontTrackIn: null, rearTrackIn: null, powerHp: null, torqueLbFt: null,
  factoryTireSize: NONE, factoryColdPsi: NONE, hasFactoryWing: null,
} as const

/** Applies one URL to many fields. */
function src(url: string, fields: (keyof CarSpec['sources'])[]) {
  return Object.fromEntries(fields.map((f) => [f, url])) as CarSpec['sources']
}

const DIMS = ['lengthIn', 'widthIn', 'heightIn', 'wheelbaseIn', 'frontTrackIn', 'rearTrackIn'] as const

// ---- Source documents ------------------------------------------------------
const MAZDA_NB_2004 = 'https://news.mazdausa.com/download/Miata-specsheet-2004-FINAL.pdf'
const MAZDA_NC_2006 = 'https://news.mazdausa.com/download/SPECS-MX5-06.pdf'
const MAZDA_ND_2024 = 'https://news.mazdausa.com/download/2024+MX-5+Spec+Deck.pdf'
const SUBARU_BRZ_2023 = 'https://media.subaru.com/download.do?id=1922'
const HONDA_CTR_2024 = 'https://hondanews.com/en-US/honda-automobiles/releases/release-ce25b2bdc6167d48c9de61f4f90554fa-2024-honda-civic-type-r-specifications-features'
const HONDA_S2000_2006 = 'https://hondanews.com/en-US/releases/release-5a35f67b82f245d1db31c6004c34c121-2006-honda-s2000-specifications'
const FORD_MUSTANG_2024 = 'https://ffperformance.co/wp-content/uploads/2023/04/2024-mustang-technical-specifications.pdf'
const CHEVY_C8_2024 = 'https://media.chevrolet.com/content/dam/Media/images/US/Vehicles/Chevrolet/Cars/Corvette/2024/2024-Chevrolet-Corvette-Stingray.pdf'
const BMW_M2_US = 'https://www.press.bmwgroup.com/usa/article/detail/T0404581EN_US/the-all-new-bmw-m2:-purebred-driving-pleasure-intensely-concentrated?language=en_US'
const PORSCHE_GT4 = 'https://newsroom.porsche.com/dam/jcr:9d46f6de-fbb6-42d8-b474-7295ec4e7e96/PAG_718_Cayman_GT4_EN.pdf'
const PORSCHE_GT3 = 'https://newsroom.porsche.com/dam/jcr:46cb0e24-ad5a-489c-a404-52c678071d03/pag-911-gt3-mt-en.pdf.PDF'
const NISSAN_Z_2023 = 'https://usa.nissannews.com/en-US/releases/2023-nissan-z-press-kit'
const SUBARU_WRX_2022 = 'https://media.subaru.com/download.do?id=1846'
const VW_GTI_2022 = 'https://media.vw.com/assets/documents/original/14657-2022GolfGTITechnicalSpecsFinalv2.pdf'
const HYUNDAI_ELANTRA_2024 = 'https://www.hyundainews.com/assets/documents/original/57216-2024ElantraSpecs092123A.pdf'
const TOYOTA_GRC_2022 = 'https://pressroom.toyota.com/first-ever-gr-corolla-rockets-out-this-fall/'
const MITSU_EVO_2008 = 'https://media.mitsubishicars.com/en-US/releases/2008-lancer-evolution-press-kit'

// Factory COLD tire-pressure sources (door-placard / owner's-manual / tire-data
// references). These are distinct from the spec-sheet sources above: a placard
// value for the OE tire size, which drivers should still confirm on their own
// door jamb. Used to prefill the "fully stock" baseline and shown on the spec sheet.
const PSI_MIATA_NB = 'https://www.wheelssize.com/tire-pressure/mazda/mx-5-miata/'
const PSI_MIATA_NC = 'https://tirepressure.com/2006-mazda-mx-5-miata-tire-pressure'
const PSI_MIATA_ND = 'https://www.mazdausa.com/static/manuals/2020/mx5/contents/10020109.html'
const PSI_GR86 = 'https://vehicle.firestonecompleteautocare.com/toyota/gr86/2022/tires/'
const PSI_CTR = 'https://techinfo.honda.com/rjanisis/pubs/OM/AH/AT402525IOM/enu/details/131271047-16992.html'
const PSI_S2000 = 'https://www.manualowl.com/am/Honda/2006-S2000/Manual/7034?page=159'
const PSI_C8 = 'https://tirepressure.com/2020-chevrolet-corvette-tire-pressure'
const PSI_GT4 = 'https://static.nhtsa.gov/odi/tsbs/2022/MC-10225853-0001.pdf'
const PSI_GT3 = 'https://static.nhtsa.gov/odi/tsbs/2025/MC-11021397-0001.pdf'
const PSI_NISSAN_Z = 'https://vehicle.firestonecompleteautocare.com/nissan/z/2023/'
const PSI_WRX = 'https://vehicle.firestonecompleteautocare.com/subaru/wrx/2022/tires'
const PSI_GTI = 'https://tirepressure.com/2022-volkswagen-gti-tire-pressure'
const PSI_ELANTRA_N = 'https://vehicle.firestonecompleteautocare.com/hyundai/elantra-n/2022/tires'
const PSI_GRC = 'https://vehicle.firestonecompleteautocare.com/toyota/gr-corolla/2023'

export const CARS: CarSpec[] = [
  {
    id: 'mazda-mx5-na', make: 'Mazda', model: 'MX-5 Miata', generation: 'NA', years: '1990–1997',
    ...ALL_NULL, sources: {}, origin: 'database',
    notes: ['No official Mazda spec sheet for the NA could be retrieved; all fields left empty. Enter your own numbers via "My car isn\'t listed".'],
  },
  {
    id: 'mazda-mx5-nb', make: 'Mazda', model: 'MX-5 Miata', generation: 'NB', years: '1999–2005',
    variant: '2004 model year, 5-speed manual',
    curbWeightLb: 2447, frontWeightPct: 50, drivetrain: 'RWD',
    lengthIn: 155.3, widthIn: 66.1, heightIn: 48.3, wheelbaseIn: 89.2, frontTrackIn: 55.7, rearTrackIn: 56.7,
    powerHp: 142, torqueLbFt: 125,
    factoryTireSize: { front: 'P205/45WR16', rear: 'P205/45WR16' }, factoryColdPsi: { front: 29, rear: 29 }, hasFactoryWing: null,
    sources: { ...src(MAZDA_NB_2004, ['curbWeightLb', 'frontWeightPct', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']), ...src(PSI_MIATA_NB, ['factoryColdPsi']) },
    notes: ['Figures are for the 2004 model year (Mazda 2004 technical specifications).', 'Cold pressure 29 psi is the door-placard value for the 205/45R16 size; other NB wheel/tire sizes differ, so confirm your door jamb.'],
    origin: 'database',
  },
  {
    id: 'mazda-mx5-nc', make: 'Mazda', model: 'MX-5 Miata', generation: 'NC', years: '2006–2015',
    variant: '2006 Sport, 6-speed manual',
    curbWeightLb: 2498, frontWeightPct: 52, drivetrain: 'RWD',
    lengthIn: 157.3, widthIn: 67.7, heightIn: 49.0, wheelbaseIn: 91.7, frontTrackIn: 58.7, rearTrackIn: 58.9,
    powerHp: 170, torqueLbFt: 140,
    factoryTireSize: { front: 'P205/45R17', rear: 'P205/45R17' }, factoryColdPsi: { front: 29, rear: 29 }, hasFactoryWing: null,
    sources: { ...src(MAZDA_NC_2006, ['curbWeightLb', 'frontWeightPct', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']), ...src(PSI_MIATA_NC, ['factoryColdPsi']) },
    notes: ['Figures are for the 2006 model year (Mazda 2006 technical specifications).', 'Cold pressure 29 psi (front/rear) is the factory door-placard value; confirm your door jamb.'],
    origin: 'database',
  },
  {
    id: 'mazda-mx5-nd2', make: 'Mazda', model: 'MX-5 Miata', generation: 'ND2', years: '2019–present',
    variant: '2024 Club soft top, 6-speed manual',
    curbWeightLb: 2368, frontWeightPct: 52, drivetrain: 'RWD',
    lengthIn: 154.1, widthIn: 68.3, heightIn: 48.8, wheelbaseIn: 90.9, frontTrackIn: 58.9, rearTrackIn: 59.17,
    powerHp: 181, torqueLbFt: 151,
    factoryTireSize: { front: 'P205/45R17', rear: 'P205/45R17' }, factoryColdPsi: { front: 29, rear: 29 },
    hasFactoryWing: false,
    sources: { ...src(MAZDA_ND_2024, ['curbWeightLb', 'frontWeightPct', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize', 'hasFactoryWing']), ...src(PSI_MIATA_ND, ['factoryColdPsi']) },
    notes: ['Figures are from the Mazda 2024 MX-5 spec deck. The Club has a port-installed rear lip spoiler, not a wing.', 'Cold pressure 29 psi (front/rear) is the Mazda owner\'s-manual placard value; confirm your door jamb.'],
    origin: 'database',
  },
  {
    id: 'toyota-gr86-subaru-brz-2', make: 'Toyota / Subaru', model: 'GR86 / BRZ', generation: '2nd gen (ZN8/ZD8)', years: '2022–present',
    variant: '2023 Subaru BRZ Limited, 6-speed manual',
    curbWeightLb: 2864, frontWeightPct: null, drivetrain: 'RWD',
    lengthIn: 167.9, widthIn: 69.9, heightIn: 51.6, wheelbaseIn: 101.4, frontTrackIn: 59.8, rearTrackIn: 61.0,
    powerHp: 228, torqueLbFt: 184,
    factoryTireSize: { front: '215/40R18', rear: '215/40R18' }, factoryColdPsi: { front: 35, rear: 35 }, hasFactoryWing: null,
    sources: { ...src(SUBARU_BRZ_2023, ['curbWeightLb', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']), ...src(PSI_GR86, ['factoryColdPsi']) },
    notes: ['Figures are from the Subaru 2023 BRZ spec sheet. GR86 trims may differ slightly.', 'Cold pressure 35 psi (front/rear) is the factory door-placard value for the OE 17"/18" tires; confirm your door jamb.'],
    origin: 'database',
  },
  {
    id: 'honda-civic-type-r-fl5', make: 'Honda', model: 'Civic Type R', generation: 'FL5', years: '2023–present',
    variant: '2024 model year',
    curbWeightLb: 3188, frontWeightPct: 62, drivetrain: 'FWD',
    lengthIn: 180.9, widthIn: 74.4, heightIn: 55.4, wheelbaseIn: 107.7, frontTrackIn: 64.0, rearTrackIn: 63.5,
    powerHp: 315, torqueLbFt: 310,
    factoryTireSize: { front: '265/30ZR19', rear: '265/30ZR19' }, factoryColdPsi: { front: 35, rear: 33 }, hasFactoryWing: true,
    sources: { ...src(HONDA_CTR_2024, ['curbWeightLb', 'frontWeightPct', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize', 'hasFactoryWing']), ...src(PSI_CTR, ['factoryColdPsi']) },
    notes: ['Honda lists a "Gloss Black Wing Spoiler" as standard (fixed, not adjustable).', 'Cold pressure 35 psi front / 33 psi rear is from Honda\'s owner\'s-manual data for the OE 265/30ZR19; confirm your door jamb.'],
    origin: 'database',
  },
  {
    id: 'honda-s2000-ap2', make: 'Honda', model: 'S2000', generation: 'AP2', years: '2004–2009',
    variant: '2006 model year',
    curbWeightLb: 2855, frontWeightPct: 50, drivetrain: 'RWD',
    lengthIn: 162.2, widthIn: 68.9, heightIn: 50.0, wheelbaseIn: 94.5, frontTrackIn: 57.9, rearTrackIn: 59.4,
    powerHp: 237, torqueLbFt: 162,
    factoryTireSize: { front: 'P215/45R17', rear: 'P245/40R17' }, factoryColdPsi: { front: 32, rear: 32 }, hasFactoryWing: null,
    sources: { ...src(HONDA_S2000_2006, ['curbWeightLb', 'frontWeightPct', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']), ...src(PSI_S2000, ['factoryColdPsi']) },
    notes: ['Figures are from Honda\'s 2006 S2000 specifications release.'],
    origin: 'database',
  },
  {
    id: 'ford-mustang-gt-s650', make: 'Ford', model: 'Mustang GT', generation: 'S650', years: '2024–present',
    variant: 'GT fastback (Ford preliminary specs, Sept 2022)',
    curbWeightLb: null, frontWeightPct: null, drivetrain: 'RWD',
    lengthIn: 189.4, widthIn: 75.4, heightIn: 55, wheelbaseIn: 107, frontTrackIn: 62, rearTrackIn: 64.7,
    powerHp: null, torqueLbFt: null,
    factoryTireSize: { front: '255/45R18', rear: '255/45R18' }, factoryColdPsi: NONE, hasFactoryWing: null,
    sources: src(FORD_MUSTANG_2024, ['drivetrain', ...DIMS, 'factoryTireSize']),
    notes: [
      'From Ford\'s "2024 Ford Mustang Preliminary Technical Specifications" (Sept 22, 2022), a Ford document read from a dealer-hosted copy because Ford\'s media site blocked automated access.',
      'Ford lists curb weight as N/A in that document, so it is left empty. Horsepower and torque are not in it.',
    ],
    origin: 'database',
  },
  {
    id: 'chevrolet-corvette-stingray-c8', make: 'Chevrolet', model: 'Corvette Stingray', generation: 'C8', years: '2020–present',
    variant: '2024 coupe',
    ...ALL_NULL,
    lengthIn: 182.3, widthIn: 76.1, heightIn: 48.6, wheelbaseIn: 107.2, frontTrackIn: 64.9, rearTrackIn: 62.4,
    powerHp: 490,
    factoryColdPsi: { front: 30, rear: 30 },
    sources: { ...src(CHEVY_C8_2024, [...DIMS, 'powerHp']), ...src(PSI_C8, ['factoryColdPsi']) },
    notes: ['From Chevrolet\'s 2024 Corvette Stingray fact sheet. 490 hp is the base engine (495 hp with Z51 or Performance Exhaust). Curb weight, torque, drivetrain and tires are not on that sheet.'],
    origin: 'database',
  },
  {
    id: 'chevrolet-camaro-ss-1le-6', make: 'Chevrolet', model: 'Camaro SS 1LE', generation: '6th gen', years: '2017–2024',
    ...ALL_NULL, sources: {}, origin: 'database',
    notes: ['Chevrolet\'s media site refused automated access, and no official SS 1LE spec sheet could be read. All fields left empty.'],
  },
  {
    id: 'bmw-m3-e46', make: 'BMW', model: 'M3', generation: 'E46', years: '2001–2006',
    ...ALL_NULL, sources: {}, origin: 'database',
    notes: ['The BMW USA press archive document for the 2002 M3 now redirects and could not be read. All fields left empty.'],
  },
  {
    id: 'bmw-m2-g87', make: 'BMW', model: 'M2', generation: 'G87', years: '2023–present',
    variant: 'US spec, 6-speed manual',
    curbWeightLb: 3814, frontWeightPct: null, drivetrain: 'RWD',
    lengthIn: 180.3, widthIn: 74.3, heightIn: 55.2, wheelbaseIn: 108.1, frontTrackIn: 63.7, rearTrackIn: 63.2,
    powerHp: 453, torqueLbFt: 406,
    factoryTireSize: { front: '275/35ZR19', rear: '285/30ZR20' }, factoryColdPsi: NONE, hasFactoryWing: null,
    sources: src(BMW_M2_US, ['curbWeightLb', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']),
    notes: ['From the BMW Group USA press release. Curb weight is the 6MT column (8AT: 3,867 lb).'],
    origin: 'database',
  },
  {
    id: 'porsche-718-cayman-gt4', make: 'Porsche', model: '718 Cayman GT4', generation: '982', years: '2020–2024',
    variant: '6-speed manual, EU technical data',
    curbWeightLb: kg(1420), frontWeightPct: null, drivetrain: 'RWD',
    lengthIn: mm(4456), widthIn: mm(1801), heightIn: mm(1269), wheelbaseIn: mm(2484), frontTrackIn: mm(1538), rearTrackIn: mm(1534),
    powerHp: kw(309), torqueLbFt: nm(420),
    factoryTireSize: { front: '245/35ZR20', rear: '295/30ZR20' }, factoryColdPsi: { front: 29, rear: 33 }, hasFactoryWing: null,
    sources: { ...src(PORSCHE_GT4, ['curbWeightLb', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']), ...src(PSI_GT4, ['factoryColdPsi']) },
    notes: [
      'Porsche EU technical data, converted from metric: 1,420 kg DIN unladen weight, 309 kW, 420 Nm, 4,456/1,801/1,269 mm, wheelbase 2,484 mm, track 1,538/1,534 mm.',
      'DIN unladen weight is measured slightly differently from U.S. curb weight.',
    ],
    origin: 'database',
  },
  {
    id: 'porsche-911-gt3-992', make: 'Porsche', model: '911 GT3', generation: '992', years: '2022–present',
    variant: '992.2 (MY2025), 6-speed manual, EU technical data',
    curbWeightLb: kg(1462), frontWeightPct: null, drivetrain: 'RWD',
    lengthIn: mm(4570), widthIn: mm(1852), heightIn: mm(1279), wheelbaseIn: mm(2457), frontTrackIn: mm(1601), rearTrackIn: mm(1553),
    powerHp: kw(375), torqueLbFt: nm(450),
    factoryTireSize: { front: '255/35ZR20', rear: '315/30ZR21' }, factoryColdPsi: { front: 30, rear: 33 }, hasFactoryWing: null,
    sources: { ...src(PORSCHE_GT3, ['curbWeightLb', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']), ...src(PSI_GT3, ['factoryColdPsi']) },
    notes: [
      'Porsche EU technical data (MY S, 10/2024), converted from metric: 1,462 kg DIN unladen weight, 375 kW, 450 Nm, 4,570/1,852/1,279 mm, wheelbase 2,457 mm, track 1,601/1,553 mm.',
      'Earlier 992.1 cars differ slightly.',
    ],
    origin: 'database',
  },
  {
    id: 'nissan-z-rz34', make: 'Nissan', model: 'Z', generation: 'RZ34', years: '2023–present',
    variant: '2023 Performance, 6-speed manual',
    curbWeightLb: 3536, frontWeightPct: pct(1995, 3536), drivetrain: 'RWD',
    lengthIn: 172.4, widthIn: 72.6, heightIn: 51.8, wheelbaseIn: 100.4, frontTrackIn: 61.2, rearTrackIn: 61.6,
    powerHp: 400, torqueLbFt: 350,
    factoryTireSize: { front: '255/40R19', rear: '275/35R19' }, factoryColdPsi: { front: 32, rear: 29 }, hasFactoryWing: false,
    sources: { ...src(NISSAN_Z_2023, ['curbWeightLb', 'frontWeightPct', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize', 'hasFactoryWing']), ...src(PSI_NISSAN_Z, ['factoryColdPsi']) },
    notes: [
      'Nissan lists axle weights (front 1,995 lb, total 3,536 lb); the front % is calculated from those.',
      'Performance grade has a rear spoiler, not a wing.',
    ],
    origin: 'database',
  },
  {
    id: 'subaru-wrx-vb', make: 'Subaru', model: 'WRX', generation: 'VB', years: '2022–present',
    variant: '2022 Premium, 6-speed manual',
    curbWeightLb: 3320, frontWeightPct: null, drivetrain: 'AWD',
    lengthIn: 183.8, widthIn: 71.9, heightIn: 57.8, wheelbaseIn: 105.2, frontTrackIn: 61.4, rearTrackIn: 61.8,
    powerHp: 271, torqueLbFt: 258,
    factoryTireSize: { front: '245/40R18', rear: '245/40R18' }, factoryColdPsi: { front: 33, rear: 32 }, hasFactoryWing: null,
    sources: { ...src(SUBARU_WRX_2022, ['curbWeightLb', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']), ...src(PSI_WRX, ['factoryColdPsi']) },
    origin: 'database',
  },
  {
    id: 'vw-golf-gti-mk8', make: 'Volkswagen', model: 'Golf GTI', generation: 'Mk8', years: '2022–present',
    variant: '2022, 6-speed manual',
    curbWeightLb: 3113, frontWeightPct: null, drivetrain: 'FWD',
    lengthIn: 168.8, widthIn: 70.4, heightIn: 57.6, wheelbaseIn: 103.6, frontTrackIn: 60.4, rearTrackIn: 59.6,
    powerHp: 241, torqueLbFt: 273,
    factoryTireSize: { front: '225/40R18', rear: '225/40R18' }, factoryColdPsi: { front: 39, rear: 39 }, hasFactoryWing: null,
    sources: { ...src(VW_GTI_2022, ['curbWeightLb', 'drivetrain', ...DIMS, 'powerHp', 'torqueLbFt', 'factoryTireSize']), ...src(PSI_GTI, ['factoryColdPsi']) },
    notes: ['Curb weight is VW\'s NHTSA figure for the manual (automatic: 3,190 lb). 18-inch all-season tire is standard; 235/35R19 summer tires on 19-inch wheels are also listed.'],
    origin: 'database',
  },
  {
    id: 'hyundai-elantra-n', make: 'Hyundai', model: 'Elantra N', generation: 'CN7', years: '2022–present',
    variant: '2024 model year',
    ...ALL_NULL,
    drivetrain: 'FWD', powerHp: 276, torqueLbFt: 289,
    factoryColdPsi: { front: 35, rear: 33 },
    sources: { ...src(HYUNDAI_ELANTRA_2024, ['drivetrain', 'powerHp', 'torqueLbFt']), ...src(PSI_ELANTRA_N, ['factoryColdPsi']) },
    notes: ['Only power, torque and drivetrain could be read cleanly from Hyundai\'s 2024 Elantra spec sheet; the N-specific dimension and weight columns did not extract reliably, so they are left empty.'],
    origin: 'database',
  },
  {
    id: 'toyota-gr-corolla', make: 'Toyota', model: 'GR Corolla', generation: 'E210', years: '2023–present',
    variant: 'Core grade (launch release)',
    ...ALL_NULL,
    curbWeightLb: 3252, wheelbaseIn: 103.9, powerHp: 300, torqueLbFt: 273,
    factoryTireSize: { front: '235/40R18', rear: '235/40R18' }, factoryColdPsi: { front: 35, rear: 33 }, hasFactoryWing: false,
    sources: { ...src(TOYOTA_GRC_2022, ['curbWeightLb', 'wheelbaseIn', 'powerHp', 'torqueLbFt', 'factoryTireSize', 'hasFactoryWing']), ...src(PSI_GRC, ['factoryColdPsi']) },
    notes: ['Toyota launch release (Sept 2022). Core has a rear lip spoiler, not a wing. Later model years list 295 lb-ft.'],
    origin: 'database',
  },
  {
    id: 'mitsubishi-lancer-evo-x', make: 'Mitsubishi', model: 'Lancer Evolution', generation: 'X', years: '2008–2015',
    variant: '2008 GSR',
    ...ALL_NULL,
    drivetrain: 'AWD', lengthIn: 177.0, widthIn: 71.3, heightIn: 58.3, wheelbaseIn: 104.3, powerHp: 291,
    factoryTireSize: { front: '245/40R18', rear: '245/40R18' },
    sources: src(MITSU_EVO_2008, ['drivetrain', 'lengthIn', 'widthIn', 'heightIn', 'wheelbaseIn', 'powerHp', 'factoryTireSize']),
    notes: ['Mitsubishi listed torque as "300 lb.-ft. (est.)", an estimate, so it is left empty. Curb weight and track not found in the 2008 press kit text.'],
    origin: 'database',
  },
]

/** Lower-case text used by the fuzzy search. */
export function carSearchText(c: CarSpec): string {
  return `${c.make} ${c.model} ${c.generation} ${c.years} ${c.variant ?? ''}`.toLowerCase()
}

export function carDisplayName(c: CarSpec): string {
  return `${c.make} ${c.model} (${c.generation})`
}
