export function detectTourismIntent(prompt = "") {
  const text = prompt.toLowerCase();

  const intents = {
    LIST_ACTIVITIES: [
      "things to do",
      "activities in",
      "list activities",
      "what can i do",
      "things to do in"
    ],

    CHEAPEST: [
      "cheap",
      "cheapest",
      "budget",
      "low cost",
      "affordable"
    ],

    LUXURY: [
      "luxury",
      "luxurious",
      "vip",
      "premium",
      "most expensive"
    ],

    FAMILY: [
      "family",
      "kids",
      "child friendly",
      "children",
      "for kids"
    ],

    ADVENTURE: [
      "adventure",
      "extreme",
      "water sports",
      "surfing",
      "jet ski"
    ],

    BEACH: [
      "beach",
      "snorkeling",
      "swimming",
      "turtle"
    ],

    FOOD: [
      "food",
      "restaurant",
      "seafood",
      "local food",
      "eat"
    ],

    NIGHTLIFE: [
      "nightlife",
      "party",
      "bar",
      "club",
      "night"
    ],

    LOCATION: [
      "where is",
      "location",
      "directions",
      "map",
      "navigate"
    ],

    PRICE: [
      "price",
      "cost",
      "how much",
      "rate"
    ]
  };

  for (const [intent, keywords] of Object.entries(intents)) {
    if (keywords.some(k => text.includes(k))) {
      return intent;
    }
  }

  return "GENERAL";
}