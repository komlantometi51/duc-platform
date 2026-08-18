"use client";

import { useFormState, useFormStatus } from "react-dom";
import { createRapport } from "@/app/(admin)/admin/projets/[id]/actions";
import { Loader2 } from "lucide-react";

const initialState = {
  message: "",
  errors: {} as any,
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-amber px-4 py-2 font-semibold text-navy transition-colors hover:bg-amber-dim disabled:cursor-not-allowed disabled:bg-slate-line disabled:text-fog"
    >
      {pending ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : (
        "Publier le rapport"
      )}
    </button>
  );
}

export default function RapportForm({ projetId }: { projetId: string }) {
  const createRapportWithId = createRapport.bind(null, projetId);
  const [state, formAction] = useFormState(createRapportWithId, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="contenu" className="text-sm font-medium text-fog">
          Contenu du rapport
        </label>
        <textarea
          id="contenu"
          name="contenu"
          rows={4}
          required
          className="mt-1 w-full rounded-md border border-slate-line bg-navy px-4 py-2 text-white placeholder:text-fog/40"
        />
        {state.errors?.contenu && (
          <p className="mt-1 text-sm text-alert">{state.errors.contenu[0]}</p>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="dateVisite" className="text-sm font-medium text-fog">
            Date de visite
          </label>
          <input
            type="date"
            id="dateVisite"
            name="dateVisite"
            required
            className="mt-1 w-full rounded-md border border-slate-line bg-navy px-4 py-2 text-white"
          />
          {state.errors?.dateVisite && (
            <p className="mt-1 text-sm text-alert">
              {state.errors.dateVisite[0]}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="photos" className="text-sm font-medium text-fog">
            Photos (optionnel)
          </label>
          <input
            type="file"
            id="photos"
            name="photos"
            multiple
            accept="image/*"
            className="mt-1 block w-full text-sm text-fog file:mr-4 file:rounded-md file:border-0 file:bg-slate-line file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-amber hover:file:text-navy"
          />
        </div>
      </div>
      <div className="flex items-center justify-between pt-2">
        <SubmitButton />
        {state.message && (
          <p
            className={`text-sm ${state.errors ? "text-alert" : "text-signal"}`}
          >
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
