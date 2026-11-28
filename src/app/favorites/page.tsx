import type {Metadata} from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import FavoritesList from '@/components/rooms/FavoritesList';
export const metadata:Metadata={title:'Saved rooms | ROOMA',description:'Organize your saved rooms and compare your options.'};
export default function FavoritesPage(){return <><Navbar/><main id="main-content" className="bg-[#FAF7F2] px-4 py-8 sm:px-8 lg:py-12"><div className="mx-auto max-w-[1320px]"><FavoritesList/></div></main><Footer/></>}
