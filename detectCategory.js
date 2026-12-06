export function detectCategory(prompt="") {

  const text = prompt.toLowerCase();

  const map = {
    adventure: ["adventure","extreme","zipline","hiking"],
    beach: ["beach","snorkel","swim","turtle"],
    food: ["food","restaurant","eat","seafood"],
    nightlife: ["nightlife","club","party","bar"],
    culture: ["museum","history","heritage","culture"]
  }

  for(const [category, words] of Object.entries(map)){
    if(words.some(w=>text.includes(w))){
      return category
    }
  }

  return null
}