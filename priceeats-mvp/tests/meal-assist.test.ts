import { describe,it,expect } from 'vitest';
import { energy } from '../src/lib/energy';
import { estimateDescription } from '../src/lib/meal-assist';
const name='雞腿便當';
const base=energy('台鐵便當南港',name,'便當',false,false);
const meal=(text:string,qty=1)=>estimateDescription(text,qty,name,base);
describe('確認餐名後試算',()=>{
  it('原餐保留標示，半份只扣一次',()=>{
    expect(meal(name).lo).toBe(536);
    expect(meal(name,.5).hi).toBe(268);
    expect(meal(name+'，吃一半',.5).hi).toBe(268);
  });
  it('半飯與半份分開處理，加蛋調整不帶回原菜單',()=>{
    const rice=meal(name+'，飯減半');
    const egg=meal(name+'，飯減半，加蛋');
    expect(rice.lo).toBeGreaterThan(268);
    expect(egg.lo).toBeGreaterThan(rice.lo);
    expect(egg.hi).toBeGreaterThan(egg.lo);
    expect(base.high).toBe(536);
  });
  it('不自動沿用不同餐點的品項標示或分類',()=>{
    expect(meal('牛肉麵').lo).toBeLessThan(meal('牛肉麵').hi);
    expect(meal('水餃10顆').hi).toBeGreaterThan(meal('水餃6顆').hi);
    expect(()=>meal('牛肉麵飯減半')).toThrow();
    expect(()=>meal('？')).toThrow();
  });
  it('菜名內的加號和加蛋不重算，另加的一顆蛋不隨主餐折半',()=>{
    const title='叉燒飯+溫泉蛋';
    const rice=energy('',title,'飯類',false,false);
    const half=estimateDescription(title+'，半份',1,title,rice);
    expect(half.other).toBe(false);
    expect(half.lo).toBe(Math.round(rice.low/2));
    const extra=meal(name+'，飯減半，加蛋',.5);
    expect([extra.lo,extra.hi]).toEqual([222,325]);
    expect(()=>meal('雞腿便當+牛肉麵')).toThrow();
    expect(meal('牛肉麵').other).toBe(true);
  });
});
