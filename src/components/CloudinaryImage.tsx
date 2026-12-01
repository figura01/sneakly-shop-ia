"use client";

import Image, { type ImageProps } from "next/image";
import { cloudinaryUrl } from "@/lib/cloudinary";

// next/image branché sur Cloudinary : chaque taille du srcset est une URL Cloudinary redimensionnée,
// sans passer par l'optimiseur d'images de Next.js. `src` est un public_id Cloudinary.
export default function CloudinaryImage({ src, alt, ...props }: Omit<ImageProps, "src" | "loader"> & { src: string }) {
  return <Image {...props} src={src} alt={alt} loader={({ src: id, width, quality }) => cloudinaryUrl(id, { width, quality })} />;
}
