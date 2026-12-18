/*
  Every photo on the site lives here.
  Leave `src` empty ("") and the slot shows as a blank placeholder.
  To add a photo: drop the file in /public/photos/ and set src to photo("your-file.jpg").
  Privacy rule: no photos of Loren, family or friends. Strangers in the background are fine.
*/

// Works both locally and on GitHub Pages (where the site lives under /Photography-Website/)
const photo = (file) => `${import.meta.env.BASE_URL}photos/${file}`;

// Hero shuffle pool: landscape shots from all five trips, flipped through as the cursor moves.
// Files live in /public/photos/hero/ (P = Prague, B = Berlin, N = New York, H = Philippines, J = Japan).
const HERO_POOL = [
  "P45", "P12", "P60", "P57", "P47",
  "B62", "B4", "B25", "B49",
  "N2", "N23", "N73", "N103", "N111",
  "H3", "H4", "H28", "H98", "H131",
  "J79", "J22", "J16", "J40", "J94", "J137", "J57",
];

export const photos = {
  hero: {
    src: photo("prague-castle-river.jpg"),
    alt: "Prague Castle above the red rooftops of Malá Strana, with a tour boat on the Vltava",
  },
  heroPool: HERO_POOL.map((id) => photo(`hero/${id}.jpg`)),

  // "What I Shoot": each topic is a row of photos you can drag through.
  // The caption on the left follows whichever photo is at the front of the row.
  expertise: {
    Streets: [
      { src: photo("manila-chinatown.jpg"), title: "Chinatown", place: "Manila, Philippines",
        alt: "Red lanterns strung over a busy Manila Chinatown street packed with motorbikes" },
      { src: photo("hero/J57.jpg"), title: "GT-R Night", place: "Tokyo, Japan",
        alt: "A white Nissan GT-R seen from behind, tail lights glowing, at the Shibuya crossing at night" },
      { src: photo("hero/N103.jpg"), title: "Carriage Stand", place: "New York, USA",
        alt: "A horse and white carriage waiting at the edge of Central Park on a wet day" },
      { src: photo("hero/H4.jpg"), title: "Kalesa", place: "Manila, Philippines",
        alt: "A horse-drawn kalesa with yellow wheels crossing a sunlit street" },
      { src: photo("hero/N2.jpg"), title: "Midtown Traffic", place: "New York, USA",
        alt: "Traffic officers waving cars through a Midtown intersection under scaffolding" },
    ],
    Architecture: [
      { src: photo("hero/B25.jpg"), title: "Bode Museum", place: "Berlin, Germany",
        alt: "The Bode Museum's dark dome and stone facade under a cloudy Berlin sky" },
      { src: photo("hero/J40.jpg"), title: "Temple Gate", place: "Kyoto, Japan",
        alt: "An ornate black and gold temple gate in Kyoto with visitors walking through" },
      { src: photo("nyc-dakota.jpg"), title: "The Dakota", place: "New York, USA",
        alt: "The Dakota's ornate gables, dormers and iron balconies beside a modern tower" },
      { src: photo("hero/P57.jpg"), title: "St. Vitus Cathedral", place: "Prague, Czechia",
        alt: "St. Vitus Cathedral seen from below, its Gothic spires against a deep blue sky" },
      { src: photo("hero/B4.jpg"), title: "Brandenburg Gate", place: "Berlin, Germany",
        alt: "The columns of the Brandenburg Gate under a bright cloudy sky" },
    ],
    Nature: [
      { src: photo("kyoto-bamboo.jpg"), title: "Bamboo Grove", place: "Kyoto, Japan",
        alt: "Tall green bamboo stalks crowding a grove in Kyoto" },
      { src: photo("nyc-coneflowers.jpg"), title: "Coneflowers", place: "New York, USA",
        alt: "Two pink coneflowers standing out against long green grass" },
      { src: photo("hero/J94.jpg"), title: "Arashiyama Hills", place: "Kyoto, Japan",
        alt: "Forested green mountains rising behind a calm river in Kyoto" },
      { src: photo("kyoto-pine-garden.jpg"), title: "Pine Garden", place: "Kyoto, Japan",
        alt: "Sculpted pines and rocks around a still garden pond under a blue sky" },
      { src: photo("kyoto-moss-garden.jpg"), title: "Moss Garden", place: "Kyoto, Japan",
        alt: "Lichen-covered rocks and young maples on a mossy bank above a still garden pond" },
    ],
  },

  // Panorama strip under "How I Work": these take turns, one every few seconds.
  panorama: [
    { src: photo("prague-rooftops-wide.jpg"), title: "Prague Rooftops", place: "Prague, Czechia",
      alt: "Wide view over Prague's rooftops under a streaked blue sky" },
    { src: photo("kyoto-garden.jpg"), title: "Castle Garden", place: "Kyoto, Japan",
      alt: "A stone garden and still pond in front of a traditional Japanese hall" },
    { src: photo("nyc-midtown.jpg"), title: "Midtown", place: "New York, USA",
      alt: "Pedestrians crossing in front of a vintage car under a red tent in Midtown" },
    { src: photo("manila-jeepney-overpass.jpg"), title: "Under the Overpass", place: "Manila, Philippines",
      alt: "A silver jeepney passing beneath an elevated road" },
  ],

  // Featured Work: one editorial column. `region` must match a name in the places list;
  // that name lights up while its photo is in the middle of the screen.
  featured: [
    { region: "Prague", shape: "tall", src: photo("prague-tyn-church.jpg"),
      alt: "The twin spires of the Týn Church rising over Old Town Square and its crowds",
      title: "Týn Church", place: "Prague, Czechia" },
    { region: "Berlin", shape: "wide", src: photo("berlin-cathedral.jpg"),
      alt: "Berlin Cathedral's green dome at the end of the Spree under a stormy sky",
      title: "Berlin Cathedral", place: "Berlin, Germany" },
    { region: "New York", shape: "wide", src: photo("nyc-times-square-wide.jpg"),
      alt: "Times Square's towers of billboards above a crowd and a red tour bus",
      title: "Times Square", place: "New York, USA" },
    { region: "Japan", shape: "tall", src: photo("kyoto-kinkakuji.jpg"),
      alt: "The golden Kinkaku-ji pavilion reflected in its pond, framed by pine trees",
      title: "Kinkaku-ji", place: "Kyoto, Japan" },
    { region: "Japan", shape: "wide", src: photo("tokyo-shibuya-crossing.jpg"),
      alt: "Crowds streaming across the Shibuya scramble crossing, seen from above",
      title: "Shibuya Crossing", place: "Tokyo, Japan" },
    { region: "Philippines", shape: "wide", src: photo("manila-folk-dance.jpg"),
      alt: "Three folk dancers in pink, blue and gold gowns swirling with tambourines raised",
      title: "Folk Dance", place: "Manila, Philippines" },
  ],

  // Services page: one photo per service, in the order of the services list (pages/Services.jsx).
  services: [
    { src: photo("prague-castle-river.jpg"), title: "Prague Castle", place: "Prague, Czechia",
      alt: "Prague Castle above the red rooftops of Malá Strana, with a tour boat on the Vltava" },
    { src: photo("berlin-cathedral.jpg"), title: "Berlin Cathedral", place: "Berlin, Germany",
      alt: "Berlin Cathedral's green dome at the end of the Spree under a stormy sky" },
    { src: photo("nyc-midtown.jpg"), title: "Midtown", place: "New York, USA",
      alt: "Pedestrians crossing in front of a vintage car under a red tent in Midtown" },
    { src: photo("kyoto-moss-garden.jpg"), title: "Moss Garden", place: "Kyoto, Japan",
      alt: "Lichen-covered rocks and young maples on a mossy bank above a still garden pond" },
  ],
};
