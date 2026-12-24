/*
 * Explore World — central template configuration
 * ---------------------------------------------------------------------------
 * Edit this file to rebrand the template. Every value below is read by the
 * bundled site at runtime; no build step is required after saving.
 *
 * Tip: keep image paths relative to index.html (for example
 * "./assets/images/my-photo.jpg") so the template keeps working when opened
 * directly from disk with file://.
 */
window.EXPLORE_WORLD_CONFIG = {
  site: {
    language: "en"
  },

  /* Brand name, wordmark accent, optional logo image, and metadata. */
  brand: {
    name: "Explore World",
    // The trailing word (or phrase) that receives the primary accent colour.
    // Leave empty for a single-colour wordmark.
    accentWord: "World",
    // Optional: replace the icon + wordmark with your own logo file.
    // Example: "./assets/images/my-logo.svg" (use a transparent PNG/SVG).
    logoImage: "",
    favicon: "./favicon.ico",
    tagline: "Explore breathtaking destinations, unforgettable experiences, and extraordinary journeys crafted just for you.",
    titleSuffix: "Luxury Travel & Curated Journeys"
  },

  seo: {
    title: "Explore World | Luxury Travel & Curated Journeys",
    description: "Explore breathtaking destinations, unforgettable experiences, and extraordinary journeys crafted just for you.",
    // Used for social sharing cards. Replace with a 1200 × 630 image when deploying.
    ogImage: "./assets/images/og-cover.jpg"
  },

  /* Brand palette. Use any valid CSS colour value (hex, rgb, hsl, oklch…). */
  theme: {
    primary: "oklch(82% 0.085 80)",
    primaryForeground: "oklch(18% 0.025 258)",
    background: "oklch(15.5% 0.022 258)",
    foreground: "oklch(96% 0.012 85)",
    card: "oklch(19.5% 0.025 256)",
    cardForeground: "oklch(96% 0.012 85)",
    popover: "oklch(20% 0.026 256)",
    popoverForeground: "oklch(96% 0.012 85)",
    secondary: "oklch(25% 0.028 255)",
    secondaryForeground: "oklch(96% 0.012 85)",
    muted: "oklch(23% 0.025 256)",
    mutedForeground: "oklch(75% 0.02 80)",
    accent: "oklch(27% 0.03 255)",
    accentForeground: "oklch(96% 0.012 85)",
    border: "oklch(90% 0.03 85 / 0.12)",
    input: "oklch(90% 0.03 85 / 0.16)",
    ring: "oklch(82% 0.085 80)",
    destructive: "oklch(70% 0.17 25)",
    radius: "0.875rem",
    // Browser UI colour on mobile. Use a solid colour close to your background.
    themeColor: "#0d1220"
  },

  /* Header and footer navigation. `id` must match a section id in the page. */
  nav: [
    { label: "Home", id: "home" },
    { label: "Destinations", id: "destinations" },
    { label: "Experiences", id: "experiences" },
    { label: "About Us", id: "about" },
    { label: "Contact", id: "contact" }
  ],

  /* The pill-shaped call-to-action button in the header. Set label to "" to hide it. */
  navCta: { label: "Plan a Trip", target: "destinations" },

  /* Hero section. `target` values map to section ids. */
  hero: {
    badge: "Travel With Rana Hamza",
    titleLead: "Discover the World",
    titleAccent: "Beyond",
    titleTail: "Your Imagination.",
    description: "Explore breathtaking destinations, unforgettable experiences, and extraordinary journeys crafted just for you.",
    primaryCta: { label: "Explore Destinations", target: "destinations" },
    secondaryCta: { label: "Start Your Journey", target: "experiences" },
    scrollCue: "Begin the journey",
    // Section the scroll cue jumps to, and its screen-reader label.
    scrollTarget: "destinations",
    scrollAriaLabel: "Scroll to destinations",
    backgroundImage: "./assets/images/hero-backdrop.jpg"
  },

  /* Destinations section chrome. Portfolio items live in `portfolio` below. */
  destinations: {
    eyebrow: "Featured destinations",
    title: "Six places that rewrite the map",
    titleEmphasis: "rewrite",
    description: "Hand-picked by our travel designers for their beauty, character, and unforgettable stays.",
    countLabel: "{count} / Curated collection",
    allLabel: "All destinations",
    filterAriaLabel: "Filter destinations by region",
    searchLabel: "Search",
    searchAriaLabel: "Search destination",
    // Text and button shown at the bottom of a destination detail modal.
    modalNote: "Tell us what you have in mind and we will shape the trip around you.",
    modalCta: "Start planning"
  },

  /*
   * Portfolio projects (rendered as destination cards).
   * Required fields: id, name, country, region, image, description.
   * Optional fields: coords, highlights[], bestTime, idealStay.
   * Regions are used automatically for the filter buttons.
   */
  portfolio: [
    {
      id: "switzerland",
      name: "Swiss Alps",
      country: "Switzerland",
      region: "Europe",
      coords: "46.82°N 8.23°E",
      image: "./assets/images/destination-swiss-alps.jpg",
      description: "Glacier lakes, storybook villages and panoramic rail journeys through the heart of the Alps.",
      highlights: ["Glacier Express panoramic rail", "Lakeside stays in Lucerne", "Summit views from the Jungfraujoch"],
      bestTime: "June – September, December – March",
      idealStay: "7 – 10 days"
    },
    {
      id: "bali",
      name: "Bali",
      country: "Indonesia",
      region: "Asia",
      coords: "8.34°S 115.09°E",
      image: "./assets/images/destination-bali.jpg",
      description: "Emerald rice terraces, ancient temples and cliffside villas above the Indian Ocean.",
      highlights: ["Sunrise over Tegallalang terraces", "Temple ceremonies in Ubud", "Private villa in Uluwatu"],
      bestTime: "April – October",
      idealStay: "8 – 12 days"
    },
    {
      id: "dubai",
      name: "Dubai",
      country: "United Arab Emirates",
      region: "Middle East",
      coords: "25.20°N 55.27°E",
      image: "./assets/images/destination-dubai.jpg",
      description: "A skyline of record-breaking towers, golden dunes and refined desert hospitality.",
      highlights: ["Sky lounge above the Burj Khalifa", "Private desert dinner under the stars", "Old Dubai souks by abra"],
      bestTime: "November – March",
      idealStay: "4 – 6 days"
    },
    {
      id: "santorini",
      name: "Santorini",
      country: "Greece",
      region: "Europe",
      coords: "36.39°N 25.46°E",
      image: "./assets/images/destination-santorini.jpg",
      description: "Whitewashed cliffs, blue domes and the most celebrated sunsets of the Aegean.",
      highlights: ["Caldera sunset sailing", "Cave suite in Oia", "Volcanic vineyard tasting"],
      bestTime: "May – October",
      idealStay: "4 – 7 days"
    },
    {
      id: "japan",
      name: "Japan",
      country: "Japan",
      region: "Asia",
      coords: "35.36°N 138.73°E",
      image: "./assets/images/destination-japan.jpg",
      description: "Neon cities, serene shrines and Mount Fuji framed by cherry blossom and pagodas.",
      highlights: ["Ryokan stay with private onsen", "Kyoto temples at dawn", "Bullet train to the Fuji Five Lakes"],
      bestTime: "March – May, October – November",
      idealStay: "14 – 21 days"
    },
    {
      id: "maldives",
      name: "Maldives",
      country: "Maldives",
      region: "Indian Ocean",
      coords: "3.20°N 73.22°E",
      image: "./assets/images/destination-maldives.jpg",
      description: "Overwater villas on turquoise lagoons, coral reefs and total barefoot seclusion.",
      highlights: ["Overwater villa with private pool", "Snorkelling with manta rays", "Sandbank dinner for two"],
      bestTime: "November – April",
      idealStay: "5 – 8 days"
    }
  ],

  /* Services / experiences section. */
  services: {
    eyebrow: "Popular experiences",
    title: "Choose how you want to feel",
    titleEmphasis: "feel",
    description: "Every journey starts with a mood. Pick yours and we'll shape the rest around it.",
    marquee: "Wanderlust · Wanderlust · Wanderlust",
    ctaLabel: "Find a destination for your mood",
    items: [
      {
        id: "mountains",
        title: "Mountain Adventures",
        tagline: "Above the clouds",
        description: "Guided treks, alpine huts and summit sunrises for travelers who want to earn the view.",
        image: "./assets/images/service-mountains.jpg",
        places: "Alps · Patagonia · Himalaya"
      },
      {
        id: "beaches",
        title: "Tropical Beaches",
        tagline: "Barefoot luxury",
        description: "Powder-white sand, private coves and lagoons the color of glass.",
        image: "./assets/images/service-beaches.jpg",
        places: "Maldives · Seychelles · Bora Bora"
      },
      {
        id: "cruises",
        title: "Luxury Cruises",
        tagline: "The sea, unhurried",
        description: "Boutique ships and yacht charters that turn every morning into a new harbor.",
        image: "./assets/images/service-cruises.jpg",
        places: "Mediterranean · Norway · Caribbean"
      },
      {
        id: "culture",
        title: "Cultural Exploration",
        tagline: "Stories in stone",
        description: "Ancient bazaars, master artisans and local hosts who open doors guidebooks can't.",
        image: "./assets/images/service-culture.jpg",
        places: "Istanbul · Kyoto · Marrakech"
      },
      {
        id: "desert",
        title: "Desert Safaris",
        tagline: "Golden silence",
        description: "Dune crossings by camel or 4x4, and luxury camps beneath the clearest skies on Earth.",
        image: "./assets/images/service-desert.jpg",
        places: "Arabia · Sahara · Wadi Rum"
      }
    ]
  },

  /* About / differentiators section. Point icons cycle automatically. */
  about: {
    eyebrow: "Why Explore World",
    title: "Journeys designed with intention",
    titleEmphasis: "intention",
    description: "We're a boutique travel studio for people who want more than a holiday. Here's what that means in practice.",
    image: "./assets/images/about-shoreline.jpg",
    imageAlt: "Aerial view of palm trees along a turquoise shoreline",
    quote: "“Travel is the only thing you buy that makes you richer.”",
    quoteLabel: "Our founding belief",
    points: [
      {
        title: "Personalized Travel Experiences",
        text: "Every itinerary starts from a conversation about you: your pace, your passions, your idea of perfect."
      },
      {
        title: "Expert Travel Guides",
        text: "Local specialists who know the hidden courtyards, the quiet viewpoints and the best table in town."
      },
      {
        title: "Premium Accommodation",
        text: "Handpicked villas, boutique hotels and iconic resorts, chosen for character as much as comfort."
      },
      {
        title: "Seamless Booking Experience",
        text: "One point of contact from first idea to the flight home, with every detail organized in one place."
      }
    ]
  },

  /* Inspiration / journal section. The first story is the large feature. */
  inspiration: {
    eyebrow: "Travel inspiration",
    title: "Stories from the edge of the map",
    titleEmphasis: "edge",
    description: "Field notes, slow-travel ideas and places worth crossing the world for.",
    readMoreLabel: "Read story",
    stories: [
      {
        id: "aurora",
        category: "Polar Journeys",
        title: "Chasing the Northern Lights Across Iceland",
        excerpt: "Winter nights, glacier lagoons and the moment the sky turns green above you.",
        body: [
          "The best aurora nights in Iceland come with patience. Head away from Reykjavik's glow, watch the cloud forecast, and keep the camera on a tripod by the door.",
          "Base yourself on the south coast between Vík and Jökulsárlón: black sand beaches by day, open dark skies by night, and glacier lagoons that reflect the lights back at you.",
          "Go between late September and March, dress in layers, and plan at least four nights to give the sky a fair chance."
        ],
        image: "./assets/images/story-aurora.jpg",
        readTime: "6 min read"
      },
      {
        id: "road",
        category: "Slow Travel",
        title: "The Art of the Unplanned Road Trip",
        excerpt: "Why the best moments happen between destinations, not at them.",
        body: [
          "Leave one day in three unplanned. It's the simplest rule for a road trip that feels like discovery instead of a schedule.",
          "Pick a region, not a route. Book the first and last night, then let the weather, a recommendation, or a view decide the rest."
        ],
        image: "./assets/images/story-road.jpg",
        readTime: "4 min read"
      },
      {
        id: "islands",
        category: "Island Life",
        title: "Seven Days, Seven Islands in the Aegean",
        excerpt: "Ferry-hopping the Cyclades from Santorini's caldera to quiet Folegandros.",
        body: [
          "The Cyclades reward travelers who move. Ferries connect most islands within two hours, so a week can cover very different moods.",
          "Start with Santorini's drama, then trade crowds for Milos's sea caves and Folegandros's clifftop village, where evenings end on a single quiet square."
        ],
        image: "./assets/images/story-islands.jpg",
        readTime: "5 min read"
      }
    ]
  },

  /*
   * Newsletter panel. Set `endpoint` to a public form endpoint that accepts
   * JSON like { "email": "reader@example.com", "form": "newsletter" }.
   * Leave it empty to show an honest "not connected" message.
   */
  newsletter: {
    titleLead: "The world, delivered to your ",
    titleAccent: "inbox",
    titleTail: "",
    description: "Our monthly travel letter: new destinations, insider stories and seasonal escapes. No spam, unsubscribe anytime.",
    placeholder: "you@example.com",
    buttonLabel: "Subscribe",
    successMessage: "Welcome aboard! You're subscribed.",
    notConfiguredMessage: "Newsletter sign-up isn't connected yet. Add an endpoint in js/config.js.",
    errorMessage: "Couldn't subscribe right now. Please try again.",
    endpoint: "",
    method: "POST",
    timeoutMs: 15000,
    extraFields: {},
    image: "./assets/images/newsletter-backdrop.jpg"
  },

  /*
   * Contact section and form.
   * -------------------------------------------------------------------------
   * Set `endpoint` to a public form service URL or your own API route that
   * accepts a JSON POST and returns a 2xx status. Never place secret API keys
   * in this file — everything here is visible to visitors.
   *
   * Works out of the box with Formspree, Basin, Getform, Web3Forms and custom
   * endpoints. See docs/CONTACT_FORM.md for setup steps and expected payloads.
   */
  contact: {
    eyebrow: "Start a conversation",
    title: "Tell us where you want to go",
    titleEmphasis: "where",
    description: "Share a few details about your next journey and a travel designer will reply with next steps.",
    endpoint: "",
    method: "POST",
    timeoutMs: 15000,
    // Optional static fields merged into every contact payload.
    extraFields: {},
    submitLabel: "Send inquiry",
    sendingLabel: "Sending…",
    nameLabel: "Your name",
    emailLabel: "Email address",
    interestLabel: "I'm interested in",
    interestPlaceholder: "Not sure yet",
    messageLabel: "Tell us about your trip",
    messagePlaceholder: "Where would you like to go, when, and what would make the trip unforgettable?",
    privacyNote: "We only use your details to reply to this inquiry.",
    successMessage: "Thank you — your inquiry has been received. We'll be in touch soon.",
    errorMessage: "We couldn't send your message. Please try again or email us directly.",
    notConfiguredMessage: "This form isn't connected yet. Add a form endpoint in js/config.js, or email us directly.",
    // Sample contact details — replace with your own.
    email: "hello@exploreworld.travel",
    phone: "+1 (555) 010-2040",
    address: "123 Harbor Way, Suite 200, Miami, FL 33101",
    hours: "Replies within one business day"
  },

  /* Footer social links. Supported icon keys: instagram, facebook, youtube, pinterest. */
  social: [
    { label: "Instagram", icon: "instagram", url: "https://www.instagram.com/" },
    { label: "Facebook", icon: "facebook", url: "https://www.facebook.com/" },
    { label: "YouTube", icon: "youtube", url: "https://www.youtube.com/" },
    { label: "Pinterest", icon: "pinterest", url: "https://www.pinterest.com/" }
  ],

  footer: {
    navigateLabel: "Navigate",
    contactLabel: "Contact",
    inspirationLabel: "Travel Inspiration",
    // Available placeholders: {year}, {brand}. For a custom notice, replace the whole line.
    copyright: "© {year} {brand}. All rights reserved.",
    tagline: "Crafted for curious travelers."
  }
};
