/*
  Every photo on the site lives here.
  Leave `src` empty ("") and the slot shows as a blank placeholder.
  To add a photo: drop the file in /public/photos/ and set src to photo("your-file.jpg").
  Rule: no photos of Loren's own crew posing; strangers in the background are fine.
*/

// Works both locally and on GitHub Pages (where the site lives under /Photography-Website/)
const photo = (file) => `${import.meta.env.BASE_URL}photos/${file}`;

export const photos = {
  hero: {
    src: photo("prague-castle-river.jpg"),
    alt: "Prague Castle above the red rooftops of Malá Strana, with a tour boat on the Vltava",
  },

  expertise: [
    {
      src: photo("prague-castle-skyline.jpg"),
      alt: "Prague Castle and St. Vitus Cathedral on the skyline across the Vltava river",
    },
    {
      src: photo("prague-rooftops-hills.jpg"),
      alt: "Red-tiled rooftops of Prague's Lesser Town with the green dome of St. Nicholas Church",
    },
  ],
  expertiseCaption: { title: "Prague Castle", place: "Prague, Czechia" },

  panorama: {
    src: photo("prague-rooftops-wide.jpg"),
    alt: "Wide view over Prague's rooftops under a streaked blue sky",
    title: "Prague Rooftops",
    place: "Prague, Czechia",
  },

  // 6 photos: 3 tall ones in the middle column, 3 wide ones on the right
  featured: {
    middle: [
      {
        src: photo("prague-tyn-church.jpg"),
        alt: "The twin Gothic spires of Týn Church rising over a crowded Old Town Square",
        title: "Týn Church",
        place: "Prague, Czechia",
      },
      {
        src: photo("berlin-tv-tower.jpg"),
        alt: "Berlin TV Tower against a deep blue sky with drifting clouds",
        title: "Berlin TV Tower",
        place: "Berlin, Germany",
      },
      {
        src: photo("prague-astronomical-clock.jpg"),
        alt: "Prague Astronomical Clock on the Old Town Hall tower, with visitors below",
        title: "Astronomical Clock",
        place: "Prague, Czechia",
      },
    ],
    right: [
      {
        src: photo("prague-st-vitus.jpg"),
        alt: "St. Vitus Cathedral seen from below, its Gothic spires against a deep blue sky",
        title: "St. Vitus Cathedral",
        place: "Prague, Czechia",
      },
      {
        src: photo("berlin-cathedral-spree.jpg"),
        alt: "Berlin Cathedral and its green dome beyond the Spree river, under a cloudy sky",
        title: "Berlin Cathedral",
        place: "Berlin, Germany",
      },
      {
        src: photo("berlin-brandenburg-gate.jpg"),
        alt: "The Brandenburg Gate columns and quadriga under a cloudy sky",
        title: "Brandenburg Gate",
        place: "Berlin, Germany",
      },
    ],
  },
};
