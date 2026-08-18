"use client";

import { useState, useRef } from "react";
import { Document, User, StatutDocument } from "@prisma/client";
import { Upload, File, Check, X, Download, Loader2 } from "lucide-react";

type DocumentAvecProprietaire = Document & {
  owner?: Pick<User, "nom" | "prenom">;
};

interface DocumentVaultProps {
  initialDocuments: DocumentAvecProprietaire[];
  projetId?: string;
  isAdmin?: boolean;
}

const statusConfig = {
  EN_ATTENTE: {
    label: "En attente",
    color: "bg-amber/20 text-amber border-amber/30",
  },
  APPROUVE: {
    label: "Approuvé",
    color: "bg-signal/20 text-signal border-signal/30",
  },
  REJETE: {
    label: "Rejeté",
    color: "bg-alert/20 text-alert border-alert/30",
  },
};

export default function DocumentVault({
  initialDocuments,
  projetId,
  isAdmin = false,
}: DocumentVaultProps) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !projetId) return;

    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("nom", file.name);
    formData.append("projetId", projetId);

    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Échec de l'upload.");
      const newDocument = await response.json();
      setDocuments((prev) => [newDocument, ...prev]);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleStatusChange = async (docId: string, statut: StatutDocument) => {
    const originalDocuments = [...documents];
    // Optimistic update
    setDocuments((docs) =>
      docs.map((d) => (d.id === docId ? { ...d, statut } : d)),
    );

    const response = await fetch(`/api/documents/${docId}/statut`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut }),
    });

    if (!response.ok) {
      // Rollback on error
      setDocuments(originalDocuments);
      alert("Erreur lors de la mise à jour du statut.");
    }
  };

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <form
          onSubmit={handleUpload}
          className="rounded-lg border border-slate-line bg-slate-card p-6"
        >
          <h3 className="font-display text-lg font-bold text-white">
            Déposer un document
          </h3>
          <div className="mt-4 flex items-center gap-4">
            <label className="flex-1 cursor-pointer rounded-md border border-dashed border-slate-line px-4 py-2 text-center text-fog transition-colors hover:border-amber hover:text-white">
              <Upload className="mx-auto mb-1 h-5 w-5" />
              <span>{file ? file.name : "Choisir un fichier"}</span>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <button
              type="submit"
              disabled={!file || isUploading}
              className="rounded-md bg-amber px-4 py-2 font-semibold text-navy transition-colors hover:bg-amber-dim disabled:cursor-not-allowed disabled:bg-slate-line disabled:text-fog"
            >
              {isUploading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                "Envoyer"
              )}
            </button>
          </div>
          {error && <p className="mt-2 text-sm text-alert">{error}</p>}
        </form>
      )}

      <div>
        <h3 className="font-display text-lg font-bold text-white">
          {isAdmin ? "Tous les documents" : "Mes documents"}
        </h3>
        <ul className="mt-4 divide-y divide-slate-line rounded-lg border border-slate-line">
          {documents.length === 0 && (
            <li className="px-4 py-3 text-sm text-fog">
              Aucun document pour le moment.
            </li>
          )}
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-4 px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <File className="h-5 w-5 text-fog" />
                <div>
                  <p className="text-sm font-medium text-white">{doc.nom}</p>
                  {isAdmin && doc.owner && (
                    <p className="text-xs text-fog">
                      Par {doc.owner.prenom} {doc.owner.nom}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`rounded border px-2 py-0.5 text-xs font-medium ${statusConfig[doc.statut].color}`}
                >
                  {statusConfig[doc.statut].label}
                </span>
                {isAdmin && doc.statut === "EN_ATTENTE" && (
                  <>
                    <button
                      onClick={() => handleStatusChange(doc.id, "APPROUVE")}
                      className="rounded p-1 text-signal transition-colors hover:bg-signal/20"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleStatusChange(doc.id, "REJETE")}
                      className="rounded p-1 text-alert transition-colors hover:bg-alert/20"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                )}
                <a
                  href={`/api/documents/${doc.id}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded p-1 text-amber transition-colors hover:bg-amber/20"
                >
                  <Download className="h-4 w-4" />
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
