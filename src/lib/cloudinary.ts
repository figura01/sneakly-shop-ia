// Images produit hébergées sur Cloudinary. La base stocke le public_id (ex. « sneakly/products/racer-90-001-1 »),
// jamais une URL complète : Cloudinary fournit la taille et le format (WebP/AVIF) demandés à la volée.
// Le cloud name n'est pas secret ; la variable d'environnement permet d'en changer sans toucher au code.
export const CLOUDINARY_CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "figura";

export const PRODUCT_IMAGE_FOLDER = "sneakly/products";

export function cloudinaryUrl(publicId: string, { width, quality }: { width: number; quality?: number }) {
  const q = quality ? `q_${quality}` : "q_auto";
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/f_auto,${q},c_limit,w_${width}/${publicId}`;
}
