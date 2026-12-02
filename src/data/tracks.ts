// Quick-pick list of well-known U.S. road courses.
// Coordinates were read from each track's Wikipedia article through the
// Wikipedia API (prop=coordinates) on 2026-12-02. Weather only needs them to
// within a few kilometres (Open-Meteo's grid is coarser than that).

export interface Track {
  id: string
  name: string
  place: string
  lat: number
  lon: number
  source?: string
}

const wiki = (title: string) => `https://en.wikipedia.org/wiki/${title}`

export const TRACKS: Track[] = [
  { id: 'road-atlanta', name: 'Michelin Raceway Road Atlanta', place: 'Braselton, GA', lat: 34.14667, lon: -83.81778, source: wiki('Road_Atlanta') },
  { id: 'vir', name: 'Virginia International Raceway', place: 'Alton, VA', lat: 36.56167, lon: -79.20472, source: wiki('Virginia_International_Raceway') },
  { id: 'watkins-glen', name: 'Watkins Glen International', place: 'Watkins Glen, NY', lat: 42.337, lon: -76.927, source: wiki('Watkins_Glen_International') },
  { id: 'lime-rock', name: 'Lime Rock Park', place: 'Lakeville, CT', lat: 41.92769, lon: -73.3836, source: wiki('Lime_Rock_Park') },
  { id: 'road-america', name: 'Road America', place: 'Elkhart Lake, WI', lat: 43.7975, lon: -87.99389, source: wiki('Road_America') },
  { id: 'laguna-seca', name: 'WeatherTech Raceway Laguna Seca', place: 'Monterey, CA', lat: 36.58417, lon: -121.75361, source: wiki('Laguna_Seca') },
  { id: 'sonoma', name: 'Sonoma Raceway', place: 'Sonoma, CA', lat: 38.16083, lon: -122.455, source: wiki('Sonoma_Raceway') },
  { id: 'cota', name: 'Circuit of the Americas', place: 'Austin, TX', lat: 30.13278, lon: -97.64111, source: wiki('Circuit_of_the_Americas') },
  { id: 'sebring', name: 'Sebring International Raceway', place: 'Sebring, FL', lat: 27.455, lon: -81.35, source: wiki('Sebring_International_Raceway') },
  { id: 'barber', name: 'Barber Motorsports Park', place: 'Birmingham, AL', lat: 33.5325, lon: -86.61889, source: wiki('Barber_Motorsports_Park') },
  { id: 'mid-ohio', name: 'Mid-Ohio Sports Car Course', place: 'Lexington, OH', lat: 40.69, lon: -82.636, source: wiki('Mid-Ohio_Sports_Car_Course') },
  { id: 'njmp', name: 'NJMP Thunderbolt', place: 'Millville, NJ', lat: 39.35897, lon: -75.06163, source: wiki('New_Jersey_Motorsports_Park') },
  { id: 'pittrace', name: 'Pittsburgh International Race Complex', place: 'Wampum, PA', lat: 40.85, lon: -80.35, source: wiki('Pittsburgh_International_Race_Complex') },
  { id: 'thunderhill', name: 'Thunderhill Raceway Park', place: 'Willows, CA', lat: 39.54033, lon: -122.33069, source: wiki('Thunderhill_Raceway_Park') },
  { id: 'summit-point', name: 'Summit Point Motorsports Park', place: 'Summit Point, WV', lat: 39.23439, lon: -77.97529, source: wiki('Summit_Point_Motorsports_Park') },
]
