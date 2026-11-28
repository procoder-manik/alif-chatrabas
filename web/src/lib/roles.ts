/** Roles a member can ask for (registration, profile), highest first. Only the admin or monitor can grant them. */
export const ROLE_CHOICES = [
  { value: "", label: "সাধারণ সদস্য" },
  { value: "monitor", label: "মেস মনিটর" },
  { value: "online_manager", label: "অনলাইন ম্যানেজার" },
  { value: "meal_manager", label: "মিল ম্যানেজার" },
  { value: "dev_manager", label: "উন্নয়ন ম্যানেজার" },
] as const;

export const REQUESTABLE_ROLES = ["meal_manager", "monitor", "online_manager", "dev_manager"] as const;
export type RequestableRole = (typeof REQUESTABLE_ROLES)[number];

export const ROLE_NAME: Record<string, string> = Object.fromEntries(ROLE_CHOICES.filter((r) => r.value).map((r) => [r.value, r.label]));
