import Link from "next/link";

/**
 * Signed-out view for screens that need an account. It keeps the page
 * fetchable and tells the reader exactly how to continue.
 */
export function SignInPrompt({ title, body }: { title: string; body: string }) {
  return (
    <section className="mx-5 mt-6 rounded-[14px] border border-line bg-surface p-5">
      <h1 className="text-[20px] font-bold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">{body}</p>
      <Link
        href="/sign-in"
        className="mt-4 inline-flex h-11 items-center rounded-[11px] bg-brand-solid px-5 text-[13.5px] font-bold text-white"
      >
        Sign in
      </Link>
    </section>
  );
}
