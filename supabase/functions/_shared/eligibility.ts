export function eligibleAge(age: unknown): age is number {
  return typeof age === "number" && Number.isInteger(age) && age >= 12 && age <= 20;
}

export type Policies = { conduct: string; refund: string };
export function policySnapshot(policies: Policies) {
  return JSON.stringify([policies.conduct, policies.refund]);
}

export function discountedFee(base: number, early: {enabled?: boolean; cutoffAt?: string; discountType?: string; discountValue?: number} | undefined, now: number) {
  const cutoff = Date.parse(early?.cutoffAt ?? "");
  const value = Math.max(0, Number(early?.discountValue) || 0);
  const discount = early?.enabled && now <= cutoff
    ? early.discountType === "fixed" ? value : base * Math.min(value, 100) / 100
    : 0;
  return Math.max(0, Math.round((base - discount) * 100) / 100);
}
