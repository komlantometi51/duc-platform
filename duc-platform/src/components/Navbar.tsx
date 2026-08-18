import Link from "next/link";

const links = [
  { href: "/", label: "Accueil" },
  { href: "/immobilier", label: "Immobilier" },
  { href: "/mes-chantiers", label: "Mes Chantiers" },
  { href: "/connexion", label: "Mon Compte" },
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-line/60 bg-navy/90 backdrop-blur">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/" className="font-display text-2xl font-extrabold tracking-tight text-white">
          DUC<span className="text-amber">.</span>
        </Link>
        <ul className="hidden gap-8 font-body text-sm font-medium text-fog md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="transition-colors hover:text-amber">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href="/connexion"
          className="rounded-md bg-amber px-4 py-2 font-body text-sm font-semibold text-navy transition-colors hover:bg-amber-dim"
        >
          Lancer un projet
        </Link>
      </nav>
    </header>
  );
}
