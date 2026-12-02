# Data audit

Rule: every number in `src/data/cars.ts` comes from a document the manufacturer published, and its source URL is stored next to it. A number that could not be verified is `null` and shows as "—". **A wrong number is worse than a missing one.**

**Coverage: 173 of 280 fields filled (20 cars × 14 fields).** The 14 fields are: curb weight, front weight %, drivetrain, length, width, height, wheelbase, front track, rear track, power, torque, factory tire size, factory cold pressure, and factory wing.

## Per car

| Car | Filled | Left empty ("—") | Source |
| --- | --- | --- | --- |
| Mazda MX-5 Miata NA (1990–97) | 0/14 | everything | No official Mazda spec sheet could be retrieved |
| Mazda MX-5 Miata NB (2004) | 12/14 | cold psi, wing | [Mazda 2004 spec sheet](https://news.mazdausa.com/download/Miata-specsheet-2004-FINAL.pdf) |
| Mazda MX-5 Miata NC (2006) | 12/14 | cold psi, wing | [Mazda 2006 specs](https://news.mazdausa.com/download/SPECS-MX5-06.pdf) |
| Mazda MX-5 Miata ND2 (2024 Club) | 14/14 | none | [Mazda 2024 MX-5 spec deck](https://news.mazdausa.com/download/2024+MX-5+Spec+Deck.pdf) |
| Toyota GR86 / Subaru BRZ (2023 BRZ Limited) | 11/14 | front weight %, cold psi, wing | [Subaru 2023 BRZ specs](https://media.subaru.com/download.do?id=1922) |
| Honda Civic Type R FL5 | 13/14 | cold psi | [Honda 2024 Civic Type R specs](https://hondanews.com/en-US/honda-automobiles/releases/release-ce25b2bdc6167d48c9de61f4f90554fa-2024-honda-civic-type-r-specifications-features) |
| Honda S2000 AP2 (2006) | 12/14 | cold psi, wing | [Honda 2006 S2000 specs](https://hondanews.com/en-US/releases/release-5a35f67b82f245d1db31c6004c34c121-2006-honda-s2000-specifications) |
| Ford Mustang GT S650 | 8/14 | curb weight, front weight %, power, torque, cold psi, wing | [Ford 2024 Mustang technical specifications (preliminary)](https://ffperformance.co/wp-content/uploads/2023/04/2024-mustang-technical-specifications.pdf), a copy of Ford's PDF hosted by a third party because Ford's own site blocked automated access |
| Chevrolet Corvette Stingray C8 (2024) | 7/14 | curb weight, front weight %, drivetrain, torque, tires, cold psi, wing | [Chevrolet 2024 Corvette Stingray fact sheet](https://media.chevrolet.com/content/dam/Media/images/US/Vehicles/Chevrolet/Cars/Corvette/2024/2024-Chevrolet-Corvette-Stingray.pdf) |
| Chevrolet Camaro SS 1LE | 0/14 | everything | Chevrolet media site refused automated access |
| BMW M3 E46 | 0/14 | everything | BMW USA press archive page now redirects; could not be read |
| BMW M2 G87 (6MT) | 11/14 | front weight %, cold psi, wing | [BMW Group USA press release](https://www.press.bmwgroup.com/usa/article/detail/T0404581EN_US/the-all-new-bmw-m2:-purebred-driving-pleasure-intensely-concentrated?language=en_US) |
| Porsche 718 Cayman GT4 | 11/14 | front weight %, cold psi, wing | [Porsche newsroom PDF](https://newsroom.porsche.com/dam/jcr:9d46f6de-fbb6-42d8-b474-7295ec4e7e96/PAG_718_Cayman_GT4_EN.pdf) |
| Porsche 911 GT3 (992) | 11/14 | front weight %, cold psi, wing | [Porsche newsroom PDF](https://newsroom.porsche.com/dam/jcr:46cb0e24-ad5a-489c-a404-52c678071d03/pag-911-gt3-mt-en.pdf.PDF) |
| Nissan Z Performance (2023) | 13/14 | cold psi | [Nissan 2023 Z press kit](https://usa.nissannews.com/en-US/releases/2023-nissan-z-press-kit) |
| Subaru WRX Premium MT (2022) | 11/14 | front weight %, cold psi, wing | [Subaru WRX specs](https://media.subaru.com/download.do?id=1846) |
| Volkswagen Golf GTI Mk8 (2022, manual) | 11/14 | front weight %, cold psi, wing | [VW 2022 Golf GTI technical specs](https://media.vw.com/assets/documents/original/14657-2022GolfGTITechnicalSpecsFinalv2.pdf) |
| Hyundai Elantra N (2024) | 3/14 | weight, weight %, all dimensions, tires, cold psi, wing | [Hyundai 2024 Elantra specs](https://www.hyundainews.com/assets/documents/original/57216-2024ElantraSpecs092123A.pdf) |
| Toyota GR Corolla (launch) | 6/14 | front weight %, drivetrain, length, width, height, tracks, cold psi | [Toyota pressroom launch release](https://pressroom.toyota.com/first-ever-gr-corolla-rockets-out-this-fall/) |
| Mitsubishi Lancer Evolution X (2008) | 7/14 | curb weight, weight %, tracks, torque, cold psi, wing | [Mitsubishi 2008 press kit](https://media.mitsubishicars.com/en-US/releases/2008-lancer-evolution-press-kit) |

## Notes on specific values

- **Unit conversions.** The Porsche figures were published in metric and are converted in code with the exact factors: lengths `mm / 25.4` rounded to 0.1 in; weight `kg × 2.20462`, power `kW / 0.745700` and torque `Nm × 0.737562`, each rounded to a whole number. The helpers `mm()`, `kg()`, `kw()` and `nm()` are in `cars.ts`.
- **Nissan Z front weight %** is computed from Nissan's published front weight and curb weight: 1,995 / 3,536 = 56.4 %.
- **Evo X torque** is null because Mitsubishi printed "300 lb.-ft. (est.)". That is an estimate, not a spec.
- **GR Corolla drivetrain** is null because the release text that was read did not state it in a form we could cite. The driver sets it in the Garage (the app asks).
- **Corvette C8 power** is 490 hp for the base engine; Chevrolet lists 495 hp with Z51 or the performance exhaust.
- **"Factory wing" = false** means the manufacturer describes a lip spoiler, not a wing (ND2 Club, GR Corolla, Nissan Z). It is information only and does not change any advice.
- **Factory cold pressure** is null for almost every car because press kits rarely list door-placard pressures. Drivers enter their own manufacturer minimum.

## Other data

- **Tracks** (`src/data/tracks.ts`): coordinates from each circuit's Wikipedia article (via the Wikipedia API). Pittsburgh International Race Complex uses a lower-precision coordinate (40.85, −80.35). That is still well inside the ~11 km weather grid.
- **User-entered cars** are tagged "Entered by you" on every field the driver typed.
- **NHTSA vPIC** supplies make and model names only, never specs.
