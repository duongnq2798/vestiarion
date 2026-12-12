import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { GUIDED_SETUP_HREF, TRY_HREF, TRY_LABEL } from "./cta";

/**
 * The landing page's close (docs/superpowers/specs/2026-10-11-landing-clarity-design.md C1): the same call to action as
 * the hero, what happens after it in order, and the guided setup for a team that would rather do it on a call with us.
 * Beside it, a wall of people at work: the small businesses the product is for, each a Pexels stock photo (free to use
 * under the Pexels license; ids below). They carry no names or quotes and are never presented as customers, so the
 * wall is decoration and hidden from assistive technology.
 */

/** Each photo's file in public/landing/people and its Pexels photo id. */
export const PEOPLE_WALL: ReadonlyArray<ReadonlyArray<{ file: string; pexels: number }>> = [
  [
    { file: "online-shop-owner", pexels: 7289739 },
    { file: "developer", pexels: 7989025 },
    { file: "coffee-bar-owner", pexels: 13736439 },
  ],
  [
    { file: "cafe-owner", pexels: 5920775 },
    { file: "agency-lead", pexels: 5186399 },
    { file: "fashion-designer", pexels: 8484131 },
    { file: "consultant", pexels: 8837516 },
  ],
  [
    { file: "shop-owner", pexels: 8422729 },
    { file: "studio-founder", pexels: 5186392 },
    { file: "accountant", pexels: 10375978 },
  ],
];

function PeopleWall() {
  return (
    <div aria-hidden className="relative hidden h-[34rem] overflow-hidden rounded-3xl lg:block">
      <div className="grid h-full grid-cols-3 gap-3">
        {PEOPLE_WALL.map((column, index) => (
          <div key={index} className={index === 1 ? "-mt-20 grid content-start gap-3" : "mt-6 grid content-start gap-3"}>
            {column.map((person) => (
              <div key={person.file} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-on-agent/10 ring-1 ring-on-agent/15">
                <Image src={`/landing/people/${person.file}.jpg`} alt="" fill sizes="10rem" className="object-cover" />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-agent to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-agent to-transparent" />
    </div>
  );
}

export function FinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="focus-inverse border-t border-agent bg-agent text-on-agent">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-center lg:gap-14">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-on-agent/80">Start with one bill</p>
          <h2 id="final-cta-title" className="mt-4 text-balance text-4xl font-semibold tracking-[-0.045em] text-on-agent sm:text-5xl">
            See what the agent decides on your next bill.
          </h2>
          <p className="mt-5 max-w-2xl text-[0.9375rem] leading-relaxed text-on-agent/90 sm:text-base">
            Sign in with your email, open a workspace in shadow mode and add a bill. Its decision and the reason arrive within about a minute. No
            wallet or funds needed to start.
          </p>
          <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg" variant="inverse">
              <Link href={TRY_HREF} data-cta="final-try">
                {TRY_LABEL}
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="border border-on-agent/40 text-on-agent hover:bg-on-agent/10 hover:text-on-agent">
              <Link href={GUIDED_SETUP_HREF} data-cta="final-guided">
                Set it up with us on a call
              </Link>
            </Button>
          </div>
          <ol className="mt-10 grid gap-3 border-t border-on-agent/25 pt-5 font-mono text-xs leading-relaxed text-on-agent/85 sm:grid-cols-2">
            {["Sign in by email link", "Open a workspace, shadow mode on", "Add one of your bills", "Read the agent's decision and why"].map((step, index) => (
              <li key={step} className="flex gap-2">
                <span className="text-on-agent">{index + 1}.</span>
                {step}
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-on-agent/85">
            Already have a workspace?{" "}
            <Link href="/login" className="font-semibold text-on-agent underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
        <PeopleWall />
      </div>
    </section>
  );
}
