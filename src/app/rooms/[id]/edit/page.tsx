import { notFound } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import EditRoomExperience from '@/components/rooms/EditRoomExperience';
import { rooms } from '@/data/rooms';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = rooms.find(item => String(item.id) === id);
  if (!room && !uuidPattern.test(id)) notFound();
  return <><Navbar/><main id="main-content" className="bg-[#FAF7F2] px-4 py-8 sm:px-8 lg:py-12"><div className="mx-auto max-w-[1160px]">{room ? <EditRoomExperience room={room}/> : <EditRoomExperience key={id} roomId={id.toLowerCase()}/>}</div></main><Footer/></>;
}
