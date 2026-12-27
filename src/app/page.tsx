export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-orange-50 to-amber-100 px-6 py-24 text-center dark:from-zinc-950 dark:to-zinc-900">
      <div className="mb-6 text-6xl" aria-hidden="true">
        🍔
      </div>
      <span className="mb-4 rounded-full bg-orange-500/10 px-4 py-1 text-sm font-semibold uppercase tracking-widest text-orange-600 dark:text-orange-400">
        Coming Soon
      </span>
      <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-zinc-900 sm:text-6xl dark:text-zinc-50">
        Kenzo YumFoods
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        We&apos;re cooking up something delicious. Fast, easy ordering from your
        favorite meals is almost ready to be served.
      </p>
      <p className="mt-10 text-sm text-zinc-500 dark:text-zinc-500">
        Stay tuned. We&apos;ll be launching soon.
      </p>
    </main>
  );
}
