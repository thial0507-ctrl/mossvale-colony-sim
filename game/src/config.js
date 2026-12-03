export const WIDTH = 40;
export const HEIGHT = 28;
export const TILE = 24;
export const DAY_SECONDS = 108;
export const SEED = 20261203;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const RESOURCES = ['Wood', 'Stone', 'Food', 'Planks'];
export const START_STOCK = { Wood: 30, Stone: 15, Food: 40, Planks: 0 };

export const PLANS = {
  House:   { w: 3, h: 3, cost: { Wood: 8, Planks: 4 }, work: 12, purpose: 'A timber cottage with beds for three settlers.' },
  Farm:    { w: 4, h: 3, cost: { Wood: 6 }, work: 9, purpose: 'Grows food. Fertile soil gives a larger harvest.' },
  Sawmill: { w: 4, h: 3, cost: { Wood: 10, Stone: 4 }, work: 14, purpose: 'The builder saws 3 wood into 2 planks here.' },
  Quarry:  { w: 4, h: 3, cost: { Wood: 8, Stone: 6 }, work: 12, purpose: 'Lets the miner cut larger loads of stone.' },
  Storage: { w: 3, h: 3, cost: { Wood: 6 }, work: 8, purpose: 'A drop-off for every harvest. Shorter walks mean more work.' },
  Well:    { w: 2, h: 2, cost: { Stone: 4 }, work: 6, purpose: 'Fresh water helps nearby farms grow faster.' },
  Torch:   { w: 1, h: 1, cost: { Wood: 2 }, work: 3, purpose: 'Lights the paths at dusk and lifts evening morale.' }
};
export const PEOPLE = [
  ['Brin', 'Woodcutter', '#a96037', '#ead0a1', '#68412c'],
  ['Tamsin', 'Farmer', '#bb913b', '#e5b180', '#72452c'],
  ['Odo', 'Miner', '#628c94', '#bc875e', '#57483c'],
  ['Wren', 'Builder', '#a9674b', '#f2c49a', '#774534'],
  ['Anselm', 'Cook', '#9a6780', '#c18d63', '#514132'],
  ['Poppy', 'Forager', '#80a059', '#f2ba8d', '#9a5437']
];
export const START_BUILDINGS = [
  ['House', 14, 6], ['House', 24, 7], ['Storage', 18, 13], ['Farm', 24, 17]
];
export const EXPANDED_BUILDINGS = [
  ['House', 20, 4], ['Farm', 18, 20], ['Sawmill', 10, 14], ['Quarry', 31, 10],
  ['Well', 22, 11], ['Torch', 15, 12], ['Torch', 23, 16], ['Torch', 28, 10]
];
