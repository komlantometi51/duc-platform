"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/base.types";
import { OPTIONS_COOKIE, SUPABASE_CLE, SUPABASE_URL } from "@/lib/config";

/** Client du navigateur (instance unique) : connexion, envoi de fichiers, temps réel. */
export const supabaseNavigateur = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_CLE, { cookieOptions: OPTIONS_COOKIE });
