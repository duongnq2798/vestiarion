import { existsSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AT_WORK_BILLS, AtWork } from "@/components/landing/AtWork";
import { featuredTxUrl } from "@/components/landing/featured-proof";
import { FinalCta, PEOPLE_WALL } from "@/components/landing/FinalCta";
import { USE_CASES } from "@/components/landing/UseCases";

const photo = (file: string) => path.join(process.cwd(), "public/landing/people", `${file}.jpg`);

describe("the landing's photos of people at work", () => {
  it("shows the use cases' own example decisions on the bills card", () => {
    const decisions = USE_CASES.slice(0, 3).map(({ decision: { payee, what, amount, tone, label } }) => ({ payee, what, amount, tone, label }));
    expect(AT_WORK_BILLS).toEqual(decisions);
  });

  it("links the paid card to the featured payment on the explorer and labels the bills as examples", () => {
    const markup = renderToStaticMarkup(<AtWork />);
    expect(markup).toContain(`href="${featuredTxUrl}"`);
    expect(markup).toContain(">Example<");
    expect(existsSync(photo("studio-owner"))).toBe(true);
  });

  it("keeps the wall of people decorative: no names, no alt text, hidden from assistive technology", () => {
    const markup = renderToStaticMarkup(<FinalCta />);
    const wall = markup.slice(markup.indexOf('aria-hidden="true"'));
    expect(wall).toContain(encodeURIComponent("/landing/people/"));
    for (const [, alt] of wall.matchAll(/<img[^>]*alt="([^"]*)"/g)) expect(alt).toBe("");
    expect(markup).not.toMatch(/trusted by|our customers|customers love/i);
  });

  it("has a file and a Pexels id for every photo on the wall", () => {
    const people = PEOPLE_WALL.flat();
    expect(people).toHaveLength(10);
    for (const person of people) {
      expect(existsSync(photo(person.file))).toBe(true);
      expect(person.pexels).toBeGreaterThan(0);
    }
  });
});
