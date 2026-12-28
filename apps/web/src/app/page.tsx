export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between gap-16 px-8 py-12 sm:px-16">
      <header className="text-2xl font-semibold tracking-tight">Hoppin</header>
      <section className="space-y-6">
        <p className="font-mono text-sm">In development</p>
        <h1 className="max-w-2xl font-heading text-6xl leading-[0.98] tracking-tight sm:text-8xl">
          One room for everyone’s photos.
        </h1>
        <p className="max-w-md text-lg text-muted-foreground">
          Share photos, videos and documents in a temporary room, or keep them
          together in a permanent one.
        </p>
      </section>
      <footer className="text-sm text-muted-foreground">
        Room creation is coming soon.
      </footer>
    </main>
  );
}
