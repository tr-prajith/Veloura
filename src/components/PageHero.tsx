type PageHeroProps = {
  eyebrow: string;
  title: string;
  image: string;
};

export default function PageHero({ eyebrow, title, image }: PageHeroProps) {
  return (
    <section
      className="relative flex min-h-[58vh] items-end bg-cover bg-center px-6 pb-16 pt-36 text-white lg:px-10"
      style={{
        backgroundImage: `linear-gradient(rgba(12,10,8,.35), rgba(12,10,8,.72)), url(${image})`,
      }}
    >
      <div className="mx-auto w-full max-w-7xl">
        <p className="text-xs uppercase tracking-[0.32em] text-gold">{eyebrow}</p>
        <h1 className="mt-4 max-w-5xl font-serif text-6xl leading-none md:text-8xl">
          {title}
        </h1>
      </div>
    </section>
  );
}
