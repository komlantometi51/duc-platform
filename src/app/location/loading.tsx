export default function Chargement() {
  return <div role="status" className="space-y-5"><span className="sr-only">Chargement</span><div className="h-9 w-64 bg-[#dfe5e9]" /><div className="grid gap-4 sm:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="h-24 bg-white" />)}</div><div className="h-72 bg-white" /></div>;
}
