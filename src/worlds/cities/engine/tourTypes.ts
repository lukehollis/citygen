// A guided tour of a city: one of its own people, in the year the city opens at, shows a newcomer around. The guide
// stands in the world at each stop, the camera flies there, the guide says a few lines, and most stops ask the
// visitor to try one thing the city can do (open a landmark, meet someone, walk, follow the goods, travel in
// time). The tour waits for it, or the visitor carries on. Featured cities have their own guide and tour written
// for them (tours/<slug>.json); any other city gets one made from its plan (generic.ts).

/** What a stop asks the visitor to try. The tour writes the instruction itself (keys, taps); the guide's lines don't. */
export type TourTaskKind =
  /** drag to look around, scroll to zoom */
  | 'look'
  /** click a landmark: the stop's landmark, or any */
  | 'open_landmark'
  /** click a house or shop */
  | 'open_house'
  /** click anyone in the street */
  | 'meet'
  /** talk with a resident: click them, then Talk */
  | 'talk'
  /** walk the streets at eye height (2) */
  | 'walk'
  /** the goods and their routes (3) */
  | 'goods'
  /** the old map draped over the city (4) */
  | 'old_map'
  /** the list of landmarks standing (5) */
  | 'landmarks'
  /** the sources (6) */
  | 'sources'
  /** move through time: the timeline, play (Space) or the next event (.) */
  | 'time'
  /** ask the guide something */
  | 'ask_guide'

export interface TourTask {
  kind: TourTaskKind
  /** open_landmark: the landmark's id (default: the stop's) */
  landmark?: string
  /** time: the year the guide suggests going to (a "take me there" button goes straight to it) */
  to?: number
  /** what the guide says once it's done (one sentence) */
  done?: string
}

export interface TourCamera {
  /** meters from what it looks at (default: from the landmark's size) */
  distance?: number
  /** degrees, -90 straight down (default -32) */
  pitch?: number
  /** compass bearing the camera looks toward (default: carry on from the last stop's) */
  heading?: number
}

export interface TourStop {
  id: string
  /** the stop's name, shown over the guide's lines */
  title: string
  /** what the camera looks at: a landmark standing in the tour's year, or a point in the city's meters (x east, z south) */
  landmark?: string
  x?: number
  z?: number
  camera?: TourCamera
  /** the year shown at this stop (default: the tour's year) */
  year?: number
  /** the time of day, 0-24 (default: leave the clock alone) */
  hour?: number
  /** what the guide says here: one to three short paragraphs */
  say: string[]
  task?: TourTask
}

export interface TourGuide {
  name: string
  /** what they're called, where it isn't the first word of their name (Wang Sanniang is Sanniang; Salvatore is Sal) */
  called?: string
  age: number
  sex: 'female' | 'male'
  /** what they do, as a phrase: "sells her husband's painted cups in the Agora" */
  occupation: string
  /** their figure: a character of the city's period from public/characters/index.json */
  character: string
  /** the atlas colorway, 0-3 */
  variant?: number
  home: string
  family?: string
  /** first words, on the welcome card */
  greeting: string
  /** how they talk (rhythm, pet words, what they notice), for the AI that speaks for them when a student chats */
  voice?: string
  /** things true of their life and city, for talking with them (civs) */
  facts?: string[]
}

export interface CityTour {
  /** the featured city's slug, or 'generic' */
  city: string
  /** the guide's own year: the tour returns to it */
  year: number
  guide: TourGuide
  stops: TourStop[]
  /** the guide's last words, after the last stop */
  farewell: string[]
}
