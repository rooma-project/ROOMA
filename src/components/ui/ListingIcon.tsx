import RoomaIcon from "./RoomaIcon";
export type ListingIconName = "home" | "plus" | "edit" | "trash" | "view" | "calendar" | "photo" | "pin" | "x" | "wallet" | "check" | "arrow" | "back" | "info" | "note" | "search";
export default function ListingIcon({name,size=20}:{name:ListingIconName;size?:number}) {
  return <RoomaIcon name={name} size={size}/>;
}
