export const ENTITY_TYPES = [
  {
    value: "accommodation",
    label: "Accommodation Provider",
    description: "Hotels and realtors managing short stays or property listings.",
  },
  {
    value: "activities",
    label: "Activities Provider",
    description: "Tours, events, attractions, transport, and experiences.",
  },
  {
    value: "government",
    label: "Government Body",
    description: "Tourism boards, ministries, councils, and public agencies.",
  },
];

export const ACCOMMODATION_TYPES = [
  "Hotel",
  "Realtor",
];

export const ACTIVITY_CATEGORIES = [
  "Tours",
  "Water Sports",
  "Culture & Heritage",
  "Food & Beverage Experiences",
  "Transportation",
  "Events",
  "Wellness",
  "Other",
];

export const GOVERNMENT_AREAS = [
  "Tourism Development",
  "Planning & Infrastructure",
  "Licensing & Compliance",
  "Culture & Heritage",
  "Safety & Emergency Management",
  "Other",
];

export function getEntityTypeLabel(value) {
  return ENTITY_TYPES.find((type) => type.value === value)?.label || "Entity";
}
