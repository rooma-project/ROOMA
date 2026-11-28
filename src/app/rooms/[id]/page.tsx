import { notFound } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import RoomDetailExperience from "@/components/rooms/RoomDetailExperience";
import { rooms } from "@/data/rooms";
export function generateStaticParams(){return rooms.map(room=>({id:String(room.id)}));}
export default async function RoomDetailPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const room=rooms.find(item=>String(item.id)===id);
 if(!room) notFound();
 return <><Navbar/><RoomDetailExperience room={room} allRooms={rooms}/><Footer/></>;
}
