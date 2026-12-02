"use client";

import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { roles } from "./auth-roles";

// Client Better Auth pour les composants du navigateur (connexion, inscription, déconnexion).
// Même origine que le site : pas besoin de baseURL.
export const authClient = createAuthClient({
  plugins: [adminClient({ roles })],
});
