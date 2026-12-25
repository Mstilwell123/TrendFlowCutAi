export const ACADEMY_LINKS = {
  guide: "https://www.kalodata.com/academy/en/docs/guide",
  highCommission:
    "https://www.kalodata.com/academy/en/docs/tutorials/high-commission-products",
  videoReferences:
    "https://www.kalodata.com/academy/en/docs/tutorials/video-references",
} as const;

export const DISCLAIMER =
  "Not affiliated with or endorsed by Kalodata; each client connects and pays for their own Kalodata account.";

export const FTC_REMINDER =
  'If you earn a commission, say and write "I earn a commission on this."';

export type Lesson = {
  id: string;
  number: number;
  minutes: number;
  title: string;
  summary: string;
  body: string[];
  links?: { href: string; label: string }[];
};

export const GLOSSARY = [
  {
    term: "GMV",
    meaning: "Gross merchandise value: the sales total Kalodata shows for a product, shop, or creator.",
  },
  {
    term: "ROAS",
    meaning: "Return on ad spend: sales divided by ad cost. A higher number means the ads brought back more sales per dollar.",
  },
  {
    term: "MCN",
    meaning: "Multi-channel network: a company that manages creators. You do not need one to start.",
  },
  {
    term: "Affiliate",
    meaning: "You promote someone else's product and earn a commission when a viewer buys.",
  },
  {
    term: "Credits",
    meaning: "Kalodata bills some tools, such as Kalopilot and script downloads, in credits on your own Kalodata plan.",
  },
] as const;

export const OVERVIEW_STEPS = [
  {
    id: "ask",
    title: "Ask",
    caption:
      "On a computer, open a Kalodata list page and click the Kalopilot icon in the bottom-right. Ask in plain words. Example prompt only: “Show beauty products with steady 30-day sales.” Kalopilot uses credits on your own Kalodata plan.",
  },
  {
    id: "check",
    title: "Check",
    caption:
      "Open the product and read the example numbers on screen. These figures are examples, not live results: 12,400 GMV, 18 promoting creators, 22% commission.",
  },
  {
    id: "money",
    title: "Do the money",
    caption:
      "Example math only: if the price is $20 and the commission is 20%, one sale pays $4. Check that the commission is worth filming before you spend a credit.",
  },
  {
    id: "study",
    title: "Study",
    caption:
      "Open Videos & Ads, set your category and reporting period, and start with an ad-view share below 25%. Watch how the video opens, shows the product, and asks for the sale. Example view count: 84,000.",
  },
  {
    id: "yours",
    title: "Make it yours",
    caption:
      "Write your own script. Do not copy theirs. If you earn a commission, say and write “I earn a commission on this.” Then film it in TrendFlow.",
  },
] as const;

export const LESSONS: Lesson[] = [
  {
    id: "what-kalodata-does",
    number: 1,
    minutes: 3,
    title: "What Kalodata does",
    summary: "Know what it can tell you, and what it cannot.",
    body: [
      "Kalodata shows what is selling on TikTok Shop. These short lessons teach you to read it and turn one idea into your own sales video.",
      "It can show products, shops, creators, videos, and ads. It cannot film the video for you, and it cannot promise a sale.",
      DISCLAIMER,
    ],
    links: [{ href: ACADEMY_LINKS.guide, label: "Kalodata Getting Started" }],
  },
  {
    id: "set-it-up",
    number: 2,
    minutes: 3,
    title: "Set it up before you search",
    summary: "Sign in, pick your market, and find Kalopilot.",
    body: [
      "Sign in to your own Kalodata account. On the web, click the flag in the top-right corner and pick the market you sell in.",
      "Kalodata's AI chat is named Kalopilot. On a computer, list pages show a Kalopilot icon in the bottom-right. Kalopilot is billed in credits on your own Kalodata plan.",
      "Left-hand filters appear on every list page except Explore. Explore is the search page, so you will not see that left filter rail there.",
    ],
    links: [{ href: ACADEMY_LINKS.guide, label: "Kalodata Getting Started" }],
  },
  {
    id: "find-products",
    number: 3,
    minutes: 5,
    title: "Find products on the way up",
    summary: "Spot real demand early, not a one-day spike.",
    body: [
      "Look at 30 days, not only 7. A 7-day dip can hide steady growth.",
      "Kalodata's tutorial lists four ways to find products: check the category over 30 days, search a keyword in Explore, look at top creators, and find hot products.",
      "On Products, sort and filter in your niche. On a product, the suggested videos show clips other creators made. Make a similar video with your own spin.",
    ],
    links: [{ href: ACADEMY_LINKS.guide, label: "Kalodata Getting Started" }],
  },
  {
    id: "films-well",
    number: 4,
    minutes: 3,
    title: "Choose something that films well",
    summary: "Pick products that sell themselves on camera.",
    body: [
      "A product films well when a viewer can see the problem and the fix in a few seconds.",
      "Hold it, use it, and say who it is for. If you cannot show it, skip it.",
    ],
  },
  {
    id: "worth-selling",
    number: 5,
    minutes: 5,
    title: "Check that it is worth selling",
    summary: "Avoid bad products and know what you keep from each sale.",
    body: [
      "Read GMV, commission, and how many creators already promote it. Rising creator counts mean competition is coming in.",
      "Do the money with the numbers on your screen. The figures in the Watch this first overview are examples only.",
    ],
    links: [
      {
        href: ACADEMY_LINKS.highCommission,
        label: "Selecting High-Commission Affiliate Products",
      },
    ],
  },
  {
    id: "affiliate",
    number: 6,
    minutes: 4,
    title: "Sell other people's products for commission",
    summary: "Find products that pay you well before they get crowded.",
    body: [
      "Affiliate product: Yes is for affiliate creators, not for sellers listing their own products.",
      "A sample starting filter from Kalodata's affiliate guide is commission over 20%, fewer than 10 promoting creators, and GMV over $5,000, sorted by 30-day growth.",
      FTC_REMINDER,
    ],
    links: [
      {
        href: ACADEMY_LINKS.highCommission,
        label: "Selecting High-Commission Affiliate Products",
      },
    ],
  },
  {
    id: "four-ways",
    number: 7,
    minutes: 4,
    title: "Four ways to find products",
    summary: "Use Kalodata's tutorial paths when one search is not enough.",
    body: [
      "These side paths come from Kalodata's tutorial, Find trending products for TikTok shop with Kalodata.",
      "Check the category: open Categories, pick yours, and check that sales hold over 30 days. Also check how many shops sell in it and its revenue growth.",
      "Search a keyword in Explore: look at the creators, shops, products, and product videos that come up. Livestream sellers can use the Livestreams tab.",
      "Look at top creators: search by name, handle, or keyword, and see what they sell, including products that are not their top sellers.",
      "Find hot products: open Products, sort by revenue for the past 7 days in your niche, and use the side filters such as trending, revenue, and affiliate.",
    ],
    links: [{ href: ACADEMY_LINKS.guide, label: "Kalodata Getting Started" }],
  },
  {
    id: "videos-and-ads",
    number: 8,
    minutes: 4,
    title: "Study videos in Videos & Ads",
    summary: "Learn from videos that worked without heavy ad spend.",
    body: [
      "Open Videos & Ads, pick your category, and set the publication date and reporting period filters.",
      "A starting filter from Kalodata's guide is an ad-view share below 25%, so you study videos that worked without heavy ad spend.",
      "Watch how each video opens, shows the product, explains the benefit, and asks the viewer to act. Write your own script.",
    ],
    links: [
      {
        href: ACADEMY_LINKS.videoReferences,
        label: "Finding Inspiration for TikTok Content",
      },
    ],
  },
  {
    id: "make-it-yours",
    number: 9,
    minutes: 3,
    title: "Make it yours, then film",
    summary: "Bring one product and one script idea back to Create.",
    body: [
      "Save what you follow. Anything you follow in Kalodata is under Explore, then Following.",
      FTC_REMINDER,
      DISCLAIMER,
      "Then open Create, film your own version, and let DNA compare it with how your posted videos did.",
    ],
    links: [
      { href: ACADEMY_LINKS.guide, label: "Kalodata Getting Started" },
      {
        href: ACADEMY_LINKS.videoReferences,
        label: "Finding Inspiration for TikTok Content",
      },
    ],
  },
];
