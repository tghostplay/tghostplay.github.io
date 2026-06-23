import { MathfieldElement } from 'mathlive';

export function createMathField(initial: string): HTMLElement & { value: string } {
  const mf = new MathfieldElement();
  mf.value = initial;
  return mf as unknown as HTMLElement & { value: string };
}
