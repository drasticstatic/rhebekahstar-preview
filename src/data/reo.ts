/*
 * Te reo Māori on this site: the register.
 *
 * The site uses a few words of te reo Māori in its own voice. This file is
 * the record of each one: where it is on the site, what it means, and where
 * its spelling and meaning were checked (29 November 2026). The words
 * themselves live with the rest of the words (session.ts, sky.ts); when one
 * is changed or added there, change this list too.
 *
 * The rule the site keeps (DESIGN.md, "Te reo Māori"):
 *   - Everyday words only: greetings, and the plain names of stars.
 *   - Macrons every time, the language marked in the page (lang="mi"), the
 *     plain meaning beside it at first use.
 *   - Nothing spiritual, nothing from a creation story, nothing that carries
 *     tikanga. Those words are Rhebe's to choose, and a speaker's to check.
 *   - No word of te reo is put in Rhebe's mouth.
 *
 * `confirmed: false` means Rhebe has not yet said yes to it.
 */
export interface ReoWord {
  mi: string;
  en: string;
  /** Where on the site it is. */
  where: string;
  /** Where it was checked. */
  source: string;
  confirmed: boolean;
}

export const reo: ReoWord[] = [
  {
    mi: "Kia ora",
    en: "hello (be well)",
    where: "the first screen, above the headline",
    source: "Te Aka Māori Dictionary, maoridictionary.co.nz, 'kia ora'",
    confirmed: false,
  },
  {
    mi: "Haere mai",
    en: "welcome, come here: said by the one who is already there to the one arriving",
    where: "the first screen, above the headline",
    source: "Te Aka Māori Dictionary, 'haere mai'",
    confirmed: false,
  },
  {
    mi: "Takurua",
    en: "Sirius",
    where: "the lookout, under the name Sirius",
    source: "Te Aka Māori Dictionary, 'Takurua'; Te Ara, the Encyclopedia of New Zealand, lists Takurua (Sirius)",
    confirmed: false,
  },
  {
    mi: "Tautoru",
    en: "Orion's Belt, the three stars in a row",
    where: "the lookout, under the name Orion",
    source: "Te Aka Māori Dictionary, 'Tautoru'",
    confirmed: false,
  },
  {
    mi: "Aotearoa",
    en: "New Zealand; written 'Aotearoa New Zealand', the Māori name first",
    where: "what a ride is not; the wish list",
    source: "Te Aka Māori Dictionary, 'Aotearoa'; the New Zealand Government's content guidance on te reo Māori",
    confirmed: false,
  },
];

/*
 * Looked at and left off the site, for Rhebe to decide (the reasons are in
 * the lab's notes): a word for the offering (koha is a gift inside a
 * relationship, not one side of an exchange); "E noho rā" for the hour after;
 * Te Matau a Māui and Rehua for Scorpius and Antares; names for the two
 * schemes; a sign-off such as "Aroha nui"; the names of birds.
 */
