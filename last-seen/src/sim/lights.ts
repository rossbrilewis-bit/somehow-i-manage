/** where a crossing is in its round of lights; the two roads take turns */
export const phaseOf = (node: number, along: number) => (node * 0.37 + (along ? 0.5 : 0)) % 1;
export const CYCLE = 26;
