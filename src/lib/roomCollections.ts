export type RoomCollection = { id: string; name: string; roomIds: number[] };
export const COLLECTION_KEY = 'rooma:room-collections:v1';
export const COLLECTION_LIMIT = 20;
export function parseCollections(raw: string): RoomCollection[] {
 try { const value: unknown = JSON.parse(raw); if(!Array.isArray(value))return [];
 const seen = new Set<string>(); const result:RoomCollection[]=[];
 for(const item of value){if(!item || typeof item.id !== 'string' || !item.id || seen.has(item.id) || typeof item.name !== 'string' || !item.name.trim() || !Array.isArray(item.roomIds))continue;
 seen.add(item.id);result.push({id:item.id,name:item.name.trim().slice(0,60),roomIds:[...new Set<number>(item.roomIds.filter((id:unknown):id is number=>typeof id==='number'&&Number.isSafeInteger(id)&&id>0))].slice(0,500)});if(result.length>=COLLECTION_LIMIT)break;}
 return result;}catch{return []}
}
export function toggleCollectionRoom(items:RoomCollection[],collectionId:string,roomId:number):RoomCollection[]{return items.map(item=>item.id===collectionId?{...item,roomIds:item.roomIds.includes(roomId)?item.roomIds.filter(id=>id!==roomId):[...item.roomIds,roomId].slice(0,500)}:item)}
