import {analyticsOn,track} from './analytics';
import {offsetDay} from './search/meal-picks';

const marker='pe-guide-first';
export function trackPlan(day:string){
  track('guide_saved');
  if(!analyticsOn())return;
  try{
    if(!localStorage.getItem(marker)){
      localStorage.setItem(marker,day);
      track('guide_first');
    }
  }catch{ /* analytics never blocks saving */ }
}
export function trackWeeklyReturn(today:string){
  if(!analyticsOn())return;
  try{
    const first=localStorage.getItem(marker);
    if(first&&first!=='done'&&today>=offsetDay(first,7)){
      localStorage.setItem(marker,'done');
      if(today<offsetDay(first,14))track('guide_return_w2');
    }
  }catch{ /* storage unavailable */ }
}
