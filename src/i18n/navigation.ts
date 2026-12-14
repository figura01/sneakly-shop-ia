import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Liens et navigation qui gardent la langue courante (/en/...) : à utiliser dans la boutique
// à la place de next/link et next/navigation.
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
