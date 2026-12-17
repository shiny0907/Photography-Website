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
  "J79", "J22", "J16", "J40", "J94", "J137", "J31",
];

export const photos = {
  hero: {
    src: photo("prague-castle-river.jpg"),
    alt: "Prague Castle above the red rooftops of Malá Strana, with a tour boat on the Vltava",
  },
  heroPool: HERO_POOL.map((id) => photo(`hero/${id}.jpg`)),

  // "What I Shoot": click a topic to swap in its two photos. The caption names the first photo.
  expertise: {
    Streets: {
      caption: { title: "Chinatown", place: "Manila, Philippines" },
      photos: [
        {
          src: photo("manila-chinatown.jpg"),
          alt: "Red lanterns strung over a busy Manila Chinatown street packed with motorbikes",
        },
        {
          src: photo("hero/J31.jpg"),
          alt: "A white car parked under glowing pink and blue karaoke signs in Tokyo at night",
        },
      ],
    },
    Architecture: {
      caption: { title: "Bode Museum", place: "Berlin, Germany" },
      photos: [
        {
          src: photo("hero/B25.jpg"),
          alt: "The Bode Museum's dark dome and stone facade under a cloudy Berlin sky",
        },
        {
          src: photo("hero/J40.jpg"),
          alt: "An ornate black and gold temple gate in Kyoto with visitors walking through",
        },
      ],
    },
    Nature: {
      caption: { title: "Bamboo Grove", place: "Kyoto, Japan" },
      photos: [
        {
          src: photo("kyoto-bamboo.jpg"),
          alt: "Tall green bamboo stalks crowding a grove in Kyoto",
        },
        {
          src: photo("hero/J94.jpg"),
          alt: "Forested green mountains rising behind a calm river in Kyoto",
        },
      ],
    },
  },

  panorama: {
    src: photo("prague-rooftops-wide.jpg"),
    alt: "Wide view over Prague's rooftops under a streaked blue sky",
    title: "Prague Rooftops",
    place: "Prague, Czechia",
  },

  // Featured Work: one editorial column. `region` must match a name in the places list;
  // that name lights up while its photo is in the middle of the screen.
  featured: [
    {
      region: "Prague",
      shape: "wide",
      src: photo("prague-st-vitus.jpg"),
      alt: "St. Vitus Cathedral seen from below, its Gothic spires against a deep blue sky",
      title: "St. Vitus Cathedral",
      place: "Prague, Czechia",
    },
    {
      region: "Berlin",
      shape: "tall",
      src: photo("berlin-tv-tower.jpg"),
      alt: "Berlin TV Tower against a deep blue sky with drifting clouds",
      title: "Berlin TV Tower",
      place: "Berlin, Germany",
    },
    {
      region: "New York",
      shape: "wide",
      src: photo("nyc-times-square.jpg"),
      alt: "Times Square billboards above red umbrellas and crowds",
      title: "Times Square",
      place: "New York, USA",
    },
    {
      region: "Japan",
      shape: "tall",
      src: photo("kyoto-kinkakuji.jpg"),
      alt: "The golden Kinkaku-ji pavilion reflected in its pond, framed by pine trees",
      title: "Kinkaku-ji",
      place: "Kyoto, Japan",
    },
    {
      region: "Japan",
      shape: "wide",
      src: photo("tokyo-shibuya-crossing.jpg"),
      alt: "Crowds streaming across the Shibuya scramble crossing, seen from above",
      title: "Shibuya Crossing",
      place: "Tokyo, Japan",
    },
    {
      region: "Philippines",
      shape: "wide",
      src: photo("manila-jeepney.jpg"),
      alt: "A chrome jeepney painted with purple and blue graphics, parked under trees",
      title: "Jeepney",
      place: "Manila, Philippines",
    },
  ],
};
