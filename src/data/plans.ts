export interface IBLPlan {
  id: string;
  name: string;
  speed: string;
  price: number;
}

export const IBL_PLANS: IBLPlan[] = [
  { id: 'essencial', name: 'Essencial', speed: '600 Mega', price: 99.90 },
  { id: 'turbo', name: 'Turbo', speed: '1 Giga', price: 129.90 },
  { id: 'esporte', name: 'Esporte', speed: '1 Giga', price: 159.90 },
  { id: 'familia', name: 'Família', speed: '1 Giga', price: 199.90 },
];
