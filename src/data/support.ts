/*
 * The support window, opened from the foot of every page.
 *
 * It gathers the ways of giving that Rhebe named on the call, each in the
 * words the road already uses. It takes no payment, holds nothing, connects
 * to no wallet and loads nothing from elsewhere.
 *
 * The last part shows a wallet address only once supportAddress and
 * supportNetwork in site.ts are both filled in. Only Rhebe can give them; no
 * helper ever does. Change `on` to false and the button and the window are gone.
 */
export interface SupportWay {
  /** A short name with no spaces. */
  id: string;
  /** Which sign sits beside it. */
  icon: "thumb" | "flower";
  /** Where it is, in a word, over the title. */
  place: string;
  title: string;
  text: string;
  /** Optional: a short list under the text. */
  list?: string[];
  /** Optional: a link under it. `panel` opens "How a ride is offered" over the page. */
  action?: { label: string; href: string; panel?: "how" };
}

export const support: {
  confirmed: boolean;
  on: boolean;
  title: string;
  lead: string;
  ways: SupportWay[];
  wallet: { place: string; title: string; waiting: string };
  foot: string;
  /** Shown on the preview only. */
  kept: string;
} = {
  confirmed: false,
  on: true,
  title: "Ways to give",
  lead: "A ride is an exchange, agreed before a time is set. These are the ways Rhebe named. Nothing on this site takes a payment.",

  ways: [
    {
      id: "offering",
      icon: "thumb",
      place: "Thumb out",
      title: "An offering for a ride",
      text: "A ride starts with an offering, not a checkout: money, a skill you already have, something you made, or anything else you can honestly give.",
      action: { label: "How a ride is offered", href: "/lookout/#offering", panel: "how" },
    },
    {
      id: "welcome",
      icon: "flower",
      place: "Always welcome",
      title: "Things Rhebe is always happy to receive",
      text: "On the call Rhebe named a few.",
      list: ["Roses, and other flowers.", "Books, and book vouchers.", "Soap from a maker Rhebe likes.", "Antipodes, the skincare from Aotearoa New Zealand."],
    },
  ],

  wallet: {
    place: "From your own wallet",
    title: "A wallet address",
    waiting: "If Rhebe adds a wallet address of Rhebe's own, it appears here with a button to copy it. Until then there is nothing to send to.",
  },

  foot: "This site sells nothing, holds nothing and connects to no wallet. Nothing here is financial advice.",
  kept: "Whether this window stays, and what is in it, is Rhebe's to say.",
};
