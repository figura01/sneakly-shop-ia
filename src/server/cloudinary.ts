import "server-only";
import { createHash } from "node:crypto";
import { CLOUDINARY_CLOUD_NAME } from "@/lib/cloudinary";

// ---------------------------------------------------------------------------
// Envoi de photos produit vers Cloudinary depuis l'administration.
// Le navigateur envoie le fichier DIRECTEMENT à Cloudinary (rien ne transite par le serveur Next),
// avec une signature calculée ici : le secret API ne quitte jamais le serveur, et la signature
// fixe l'identifiant et les formats acceptés (impossible de s'en servir pour autre chose).
//   CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET : Cloudinary > Settings > API Keys
// ---------------------------------------------------------------------------

export function isCloudinaryUploadConfigured() {
  return Boolean(process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

/** Signature Cloudinary : paramètres triés « a=1&b=2 » suivis du secret, en SHA-1. */
export function cloudinarySignature(params: Record<string, string | number>, secret: string) {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(toSign + secret).digest("hex");
}

export type SignedUpload = {
  url: string;
  fields: Record<string, string>;
  publicId: string;
};

/** Paramètres d'un envoi signé pour un identifiant donné (valables une heure côté Cloudinary). */
export function signUpload(publicId: string): SignedUpload | null {
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!apiKey || !secret) return null;
  const params = {
    allowed_formats: "jpg,jpeg,png,webp,avif",
    overwrite: "false",
    public_id: publicId,
    timestamp: Math.floor(Date.now() / 1000),
  };
  const signature = cloudinarySignature(params, secret);
  return {
    url: `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    fields: { ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), api_key: apiKey, signature },
    publicId,
  };
}
