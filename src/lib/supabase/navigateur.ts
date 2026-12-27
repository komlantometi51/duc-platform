"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/base.types";
import { OPTIONS_COOKIE, SUPABASE_CLE, SUPABASE_URL } from "@/lib/config";

/**
 * Client du navigateur (instance unique) : connexion, envoi de fichiers, temps réel.
 * La liaison en direct se ferme deux secondes après la dernière écoute (cinquante par défaut) : assez pour passer d'une conversation à l'autre.
 */
export const supabaseNavigateur = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_CLE, { cookieOptions: OPTIONS_COOKIE, realtime: { disconnectOnEmptyChannelsAfterMs: 2000 } });
