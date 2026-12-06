export function detectParish(prompt = "") {
  const text = prompt.toLowerCase();

  const parishes = [
    "christ church",
    "st michael",
    "st james",
    "st peter",
    "st lucy",
    "st philip",
    "st george",
    "st john",
    "st joseph",
    "st thomas",
    "st andrew"
  ];

  for (const parish of parishes) {
    if (text.includes(parish)) {
      return parish;
    }
  }

  return null;
}