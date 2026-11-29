import {notFound} from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import EditRoomExperience from '@/components/rooms/EditRoomExperience';
import {rooms} from '@/data/rooms';
export function generateStaticParams(){return rooms.map(room=>({id:String(room.id)}))}
export default async function EditRoomPage({params}:{params:Promise<{id:string}>}){const {id}=await params;const room=rooms.find(item=>String(item.id)===id);if(!room)notFound();return <><Navbar/><main id="main-content" className="bg-[#FAF7F2] px-4 py-8 sm:px-8 lg:py-12"><div className="mx-auto max-w-[1160px]"><EditRoomExperience room={room}/></div></main><Footer/></>}
