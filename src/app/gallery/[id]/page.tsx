import { INITIAL_GALLERY_ITEMS } from "@/data/galleryData";
import GalleryItemRedirect from "./GalleryItemRedirect";

export function generateStaticParams() {
  return INITIAL_GALLERY_ITEMS.map(({ id }) => ({ id }));
}

export default function GalleryItemPage() {
  return <GalleryItemRedirect />;
}
