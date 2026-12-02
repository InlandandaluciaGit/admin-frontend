import type { FilterCategory, FilterRecommendation } from "@/types/analytics";

export const CATEGORY_LABEL: Record<FilterCategory, string> = {
  type: "Property type",
  location: "Location",
  price: "Price",
  rooms: "Bedrooms & bathrooms",
  features: "Features & amenities",
  status: "Property status",
  other: "Other & advanced",
};

export const CATEGORY_ORDER: FilterCategory[] = ["type", "location", "price", "rooms", "features", "status", "other"];

export const RECOMMENDATION_LABEL: Record<FilterRecommendation, string> = {
  retain: "Retain",
  improve: "Improve",
  redundant: "Redundant",
  "remove-or-implement": "Remove or implement",
  review: "Review",
};
