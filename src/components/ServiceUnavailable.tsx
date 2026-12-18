import Link from "next/link";

export default function ServiceUnavailable({ title }: { title: string }) {
  return (
    <section className="container mx-auto min-h-[50vh] px-4 py-16">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-4 text-muted-foreground">Production setup is in progress.</p>
      <Link href="/practice/index.html" className="mt-6 inline-block text-primary underline">
        Open Yoga and Workout
      </Link>
    </section>
  );
}
