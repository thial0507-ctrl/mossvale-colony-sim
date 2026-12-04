export const WIDTH = 40;
export const HEIGHT = 28;
export const TILE = 24;
export const DAY_SECONDS = 108;
export const SEED = 20261203;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const RESOURCES = ['Wood', 'Planks', 'Stone', 'Grain', 'Flour', 'Food'];
export const START_STOCK = { Wood: 30, Stone: 15, Food: 40, Planks: 0, Grain: 0, Flour: 0 };

export const PLANS = {
  House:   { w: 3, h: 3, cost: { Wood: 8, Planks: 4 }, work: 12, purpose: 'A timber cottage with beds for three settlers.' },
  Farm:    { w: 4, h: 3, cost: { Wood: 6 }, work: 9, purpose: 'Grows grain. Fertile soil gives a larger harvest.' },
  Sawmill: { w: 4, h: 3, cost: { Wood: 10, Stone: 4 }, work: 14, purpose: 'The builder saws 3 wood into 2 planks here.' },
  Quarry:  { w: 4, h: 3, cost: { Wood: 8, Stone: 6 }, work: 12, purpose: 'Lets the miner cut larger loads of stone.' },
  Storage: { w: 3, h: 3, cost: { Wood: 6 }, work: 8, purpose: 'A drop-off for every harvest. Shorter walks mean more work.' },
  Well:    { w: 2, h: 2, cost: { Stone: 4 }, work: 6, purpose: 'Fresh water helps nearby farms grow faster.' },
  Torch:   { w: 1, h: 1, cost: { Wood: 2 }, work: 3, purpose: 'Lights the paths at dusk and lifts evening morale.' },
  Windmill:{ w:3,h:3,cost:{Wood:9,Stone:4},work:13,purpose:'Wind turns two grain into two flour. Its sails work without a settler.' },
  Bakery:{ w:3,h:3,cost:{Wood:8,Planks:2},work:12,purpose:'A cook bakes two flour and one wood into six food. Fresh bread lifts morale.' },
  'Village Hall':{ w:4,h:3,cost:{Planks:12,Stone:20},work:20,purpose:'A shared hearth saves one wood each cold night. Housed, fed settlers keep at least content morale.' }
};
export const RECIPES = {
  Windmill:{cost:{Grain:2},kind:'Flour',amount:2,time:9},
  Bakery:{cost:{Flour:2,Wood:1},kind:'Food',amount:6,time:5},
  Sawmill:{cost:{Wood:3},kind:'Planks',amount:2,time:4}
};
export const LEDGER = {
  House:['Shelter','3 beds'],Farm:['Food','4–6 grain'],Sawmill:['Industry','3 wood → 2 planks'],
  Quarry:['Industry','5 stone / load'],Storage:['Industry','Shorter hauls'],Well:['Food','Crops grow 67% faster'],
  Torch:['Civic','Evening morale'],Windmill:['Food','2 grain → 2 flour'],
  Bakery:['Food','2 flour + 1 wood → 6 food'],'Village Hall':['Civic','Shared heat & morale']
};
export const MORALE_PACE = {Happy:1.15,Content:1,Worried:.85,Hungry:.6};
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
