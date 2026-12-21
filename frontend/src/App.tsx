const services = [
  { title: "Buy books", detail: "Explore books available to purchase.", symbol: "▤" },
  { title: "Rent books", detail: "Borrow books for a chosen period.", symbol: "↻" },
  { title: "Sell books", detail: "List books for other readers.", symbol: "＋" },
  { title: "Read & download", detail: "Access eligible digital books.", symbol: "◫" }
];

export default function App() {
  return (
    <main className="min-h-screen bg-[#f7f3e9] text-[#203a31]">
      <header className="border-b border-[#d9d1bf] bg-[#fffdf7]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <a className="flex items-center gap-3 font-semibold tracking-[0.16em]" href="#home" aria-label="PUTHAGAM home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#214b3d] text-xl text-white" aria-hidden="true">પ</span>
            <span>PUTHAGAM</span>
          </a>
          <span className="text-sm text-[#65766b]">Your bookshelf, connected</span>
        </div>
      </header>

      <section id="home" className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[1.15fr_.85fr] md:items-center md:py-24">
        <div>
          <p className="mb-4 text-xs font-bold tracking-[0.24em] text-[#a45c3d]">A MARKETPLACE FOR EVERY READER</p>
          <h1 className="max-w-2xl font-serif text-5xl leading-[1.08] md:text-7xl">Every book deserves another story.</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-[#65766b]">Buy, rent, sell and discover books in one place. PUTHAGAM brings readers and book communities together.</p>
        </div>
        <div className="rounded-[2rem] border border-[#e1d8c6] bg-[#eee7d7] p-8 shadow-sm">
          <div className="grid grid-cols-3 items-end gap-3" aria-label="Decorative illustration of books">
            <div className="h-36 rounded-t-lg bg-[#a45c3d]" />
            <div className="h-48 rounded-t-lg bg-[#214b3d]" />
            <div className="h-40 rounded-t-lg bg-[#c69b54]" />
          </div>
          <p className="mt-5 font-serif text-2xl">Read. Share. Repeat.</p>
          <p className="mt-2 text-sm text-[#65766b]">A new PUTHAGAM application foundation.</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="mb-7">
          <h2 className="font-serif text-3xl">Explore PUTHAGAM</h2>
          <p className="mt-2 text-[#65766b]">The four core services, ready to be migrated feature by feature.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service) => (
            <article key={service.title} className="rounded-2xl border border-[#e1d8c6] bg-[#fffdf7] p-5">
              <span className="mb-5 grid h-11 w-11 place-items-center rounded-xl bg-[#e9eee7] text-xl text-[#214b3d]" aria-hidden="true">{service.symbol}</span>
              <h3 className="font-semibold">{service.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#65766b]">{service.detail}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="border-t border-[#d9d1bf] bg-[#fffdf7] px-5 py-6 text-center text-sm text-[#65766b]">© {new Date().getFullYear()} PUTHAGAM</footer>
    </main>
  );
}