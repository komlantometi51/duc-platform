import { prisma } from "@/lib/prisma";
import DocumentVault from "@/components/DocumentVault";

export default async function AdminDocumentsPage() {
  const documents = await prisma.document.findMany({
    include: {
      owner: { select: { nom: true, prenom: true } },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="font-display text-4xl font-extrabold text-white">
        Gestion des Documents
      </h1>
      <p className="mt-2 text-fog">Approuvez ou rejetez les documents soumis par les clients.</p>
      <div className="mt-10"><DocumentVault initialDocuments={documents} isAdmin={true} /></div>
    </div>
  );
}