'use client';
import {useSyncExternalStore,useMemo} from 'react';
import {COLLECTION_KEY,COLLECTION_LIMIT,parseCollections,toggleCollectionRoom,type RoomCollection} from './roomCollections';
const EVENT='rooma:collections-change';
function snapshot(){try{return localStorage.getItem(COLLECTION_KEY)??'[]'}catch{return '[]'}}
function subscribe(notify:()=>void){const storage=(e:StorageEvent)=>{if(e.key===COLLECTION_KEY||e.key===null)notify()};window.addEventListener('storage',storage);window.addEventListener(EVENT,notify);return()=>{window.removeEventListener('storage',storage);window.removeEventListener(EVENT,notify)}}
function write(items:RoomCollection[]){try{localStorage.setItem(COLLECTION_KEY,JSON.stringify(items));window.dispatchEvent(new Event(EVENT));return true}catch{return false}}
function create(name:string){const items=parseCollections(snapshot());const clean=name.trim().slice(0,60);if(!clean||items.length>=COLLECTION_LIMIT)return null;const id=crypto.randomUUID?.()??`${Date.now()}-${Math.random().toString(36).slice(2)}`;return write([...items,{id,name:clean,roomIds:[]}])?id:null}
function remove(id:string){return write(parseCollections(snapshot()).filter(item=>item.id!==id))}
function toggle(id:string,roomId:number){const items=parseCollections(snapshot());return items.some(c=>c.id===id)&&write(toggleCollectionRoom(items,id,roomId))}
export function useRoomCollections(){const raw=useSyncExternalStore(subscribe,snapshot,()=> '[]');return {collections:useMemo(()=>parseCollections(raw),[raw]),create,remove,toggle}}
