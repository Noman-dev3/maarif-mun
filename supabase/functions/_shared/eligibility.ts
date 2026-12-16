// These IDs are also keys in the pricing table and existing registrations.
export function delegateCategory(age: number) {
  if (!Number.isInteger(age) || age < 12 || age > 22) return "";
  return age <= 15 ? "Juniors Category" : "Seniors Category";
}
