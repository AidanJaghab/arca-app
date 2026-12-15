export type Unit = 'lb' | 'kg';

export const KG_PER_LB = 0.45359237;

let unit: Unit = 'lb';

export const setUnit = (next: Unit) => {
  unit = next;
};

export const getUnit = () => unit;

export const shown = (lb: number) => (unit === 'kg' ? Math.round(lb * KG_PER_LB * 2) / 2 : Math.round(lb * 10) / 10);

export const shownLoad = (lb: number) => (unit === 'kg' ? Math.round((lb * KG_PER_LB) / 2.5) * 2.5 : lb);

export const toLb = (value: number) => (unit === 'kg' ? value / KG_PER_LB : value);

export const weightText = (lb: number, load = false) => (lb === 0 ? 'bodyweight' : `${load ? shownLoad(lb) : shown(lb)} ${unit}`);

export const stepText = (lb: number) => (unit === 'kg' ? `${lb >= 10 ? 5 : 2.5} kg` : `${lb} lb`);

let bodyweightLb: number | undefined;

export const setBodyweight = (lb: number | undefined) => {
  bodyweightLb = lb;
};

export const getBodyweight = () => bodyweightLb;
