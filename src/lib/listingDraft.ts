export const currencies = ["TRY","EUR","USD","GBP","CAD","AUD","CHF","NOK","SEK","DKK","PLN","UAH","RUB","JPY","KRW","CNY","AED","SAR","BRL","INR","NZD","MXN","ZAR","HKD","SGD","CZK","HUF","RON","ISK","IDR","MYR","THB","PHP","VND","EGP","MAD","QAR","KWD","CLP","COP","PEN","ARS","TWD","NGN","KES","PKR","BDT"] as const;
export type ListingDraft = {title:string; city:string; country:string; neighbourhood:string; description:string; currency:string; rent:string; utilities:string; deposit:string; size:string; furnished:string; roomType:string; startDate:string; endDate:string};
export type DraftError = 'invalidForm'|'dateInvalid'|'photoRequired';
const numberValid=(v:string,min:number)=>v.trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=Number.MAX_SAFE_INTEGER/4;
function dateValid(v:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;}
export function validateListingStep(d:ListingDraft,step:number,photoCount:number):DraftError|null {
 if(step===0 && (!d.title.trim()||d.title.length>100||!d.city.trim()||!d.country.trim()||!d.neighbourhood.trim()||d.description.trim().length<20||d.description.length>2000))return 'invalidForm';
 if(step===1 && (!currencies.some(code=>code===d.currency)||!numberValid(d.rent,1)||!numberValid(d.utilities,0)||!numberValid(d.deposit,0)||!numberValid(d.size,1)||!['yes','no'].includes(d.furnished)||!['private','shared','studio'].includes(d.roomType)))return 'invalidForm';
 if(step===2){if(!dateValid(d.startDate)||(d.endDate&&!dateValid(d.endDate)))return 'invalidForm';if(d.endDate&&d.endDate<d.startDate)return 'dateInvalid';}
 if(step===3&&photoCount<1)return 'photoRequired';
 return null;
}
export function listingTotals(d:ListingDraft){const amount=(v:string)=>numberValid(v,0)?Number(v):0;const monthly=amount(d.rent)+amount(d.utilities);return {monthly,moveIn:monthly+amount(d.deposit)};}
