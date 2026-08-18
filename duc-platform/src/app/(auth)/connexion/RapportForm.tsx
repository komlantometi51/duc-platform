"use client";

import { useFormState, useFormStatus } from "react-dom";
import { createRapport } from "@/app/(admin)/projets/[id]/actions";
import { Loader2 } from "lucide-react";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-amber px-4 py-2 font-semibold text-navy transition-colors hover:bg-amber-dim disabled:cursor-not-allowed disabled:bg-slate-line"
    >
      {pending ? <Loader2 className="animate-spin" /> : "Publier le rapport"}
    </button>
  );
}

export default function RapportForm({ projetId }: { projetId: string }) {
  const initialState = { message: null, errors: {} };
  const createRapportWithId = createRapport.bind(null, projetId);
  const [state, dispatch] = useFormState(createRapportWithId, initialState);

  return (
    <form action={dispatch} className="space-y-4">
      <div>
        <label htmlFor="dateVisite" className="text-sm font-medium text-fog">
          Date de la visite
        </label>
        <input
          id="dateVisite"
          name="dateVisite"
          type="date"
          required
          className="mt-1 w-full rounded-md border border-slate-line bg-slate-card px-4 py-2 text-white"
        />
      </div>
      <div>
        <label htmlFor="contenu" className="text-sm font-medium text-fog">
          Contenu du rapport
        </label>
        <textarea
          id="contenu"
          name="contenu"
          rows={5}
          required
          className="mt-1 w-full rounded-md border border-slate-line bg-slate-card px-4 py-2 text-white"
        />
        {state.errors?.contenu && (
          <p className="text-sm text-alert mt-1">{state.errors.contenu[0]}</p>
        )}
      </div>
      <div>
        <label htmlFor="photos" className="text-sm font-medium text-fog">
          Photos du chantier (optionnel)
        </label>
        <input
          id="photos"
          name="photos"
          type="file"
          multiple
          accept="image/*"
          className="mt-1 w-full text-sm text-fog file:mr-4 file:rounded-md file:border-0 file:bg-slate-line file:px-4 file:py-2 file:text-white hover:file:bg-amber hover:file:text-navy"
        />
      </div>
      <SubmitButton />
      {state.message && !state.errors && (
        <p className="text-sm text-signal mt-2">{state.message}</p>
      )}
    </form>
  );
}
