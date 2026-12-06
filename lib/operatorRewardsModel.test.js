import {expect,it} from 'vitest';
import {creatorSlug,makePromoCode,purchaseAmountMinor,pointsFromPurchase,normalizePurchaseTasks,purchaseEarningRule} from './operatorRewardsModel.js';
it('creates a creator-linked, non-predictable promo code without trusting a typed code',()=>{
 expect(creatorSlug('Island Créator')).toBe('ISLANDCREA');expect(makePromoCode('Island Creator')).toMatch(/^ISLANDCREA-[0-9A-F]{8}$/);
 expect(makePromoCode('Island Creator')).not.toBe(makePromoCode('Island Creator'));
 expect(()=>creatorSlug('!!')).toThrow();
});
it('uses exact minor units and floors earned points',()=>{
 expect(purchaseAmountMinor('45.25')).toBe(4525);expect(pointsFromPurchase(4525,2)).toBe(90);
 expect(pointsFromPurchase(199,3)).toBe(5);
 for(const bad of ['1.234','-1','0','1000000','2e2','1,000'])expect(()=>purchaseAmountMinor(bad)).toThrow();
 expect(()=>pointsFromPurchase(1,1)).toThrow();expect(()=>pointsFromPurchase(99999999,100)).toThrow();
});
it('validates multiple purchase tasks and uses only the chosen task rate',()=>{
 const tasks=normalizePurchaseTasks([{title:'Dining',details:'Restaurant receipts',points_per_unit:2},{title:'Activities',points_per_unit:5}]);
 expect(tasks).toHaveLength(2);expect(tasks[0].id).not.toBe(tasks[1].id);
 expect(purchaseEarningRule({points_per_unit:1,purchase_tasks:tasks},tasks[1].id).points_per_unit).toBe(5);
 expect(()=>purchaseEarningRule({purchase_tasks:tasks},'forged')).toThrow();
 expect(()=>normalizePurchaseTasks([{...tasks[0]},{...tasks[0]}])).toThrow();
 expect(()=>normalizePurchaseTasks([{title:'Dinner',points_per_unit:1000}])).toThrow();
 expect(purchaseEarningRule({points_per_unit:2,purchase_tasks:[]}).points_per_unit).toBe(2);
});
