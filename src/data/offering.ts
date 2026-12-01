/*
 * How a ride is offered, and the way to write to Rhebe.
 *
 * The address is empty on purpose. It is Rhebe's to give: until Rhebe says
 * which address to publish, the site shows the steps and says the address
 * will be here. Nothing is ever sent by the site itself; "Write to Rhebe"
 * opens the visitor's own email.
 */

export const offering: {
  confirmed: boolean;
  heading: string;
  lead: string;
  steps: string[];
  kindsHeading: string;
  kinds: string[];
  money: string;
  /** Rhebe's wish list: empty until Rhebe gives a link. */
  wishList: { label: string; href: string };
  wishListSoon: string;
  /**
   * Things Rhebe named on the call as always welcome. `kept` is a line shown
   * on the preview only, where something of Rhebe's is still to come.
   */
  wish: { heading: string; lead: string; items: { text: string; kept?: string }[]; own: string };
  write: {
    label: string;
    /** The address to write to. Empty hides the button. */
    address: string;
    subject: string;
    /** The first lines of the email, for the visitor to finish. */
    body: string;
    waiting: string;
    note: string;
    /** Shown on the preview only. */
    kept: string;
  };
} = {
  confirmed: false,
  heading: "Thumb out",
  lead: "A ride starts with an offering, not a checkout.",

  /* A real order, so the site numbers them. */
  steps: [
    "Write to Rhebe and say you would like to catch a ride.",
    "Say what you would offer in exchange.",
    "Rhebe says yes or no. An offer is not a booking, and the car does not stop for every thumb.",
    "On a yes, Rhebe sends the coming week's spaces and you choose one.",
  ],

  kindsHeading: "An offering can be",
  kinds: [
    "money, if that is what sits right with you",
    "a skill you already have",
    "something you made: artwork, a book you wrote",
    "something from Rhebe's wish list",
    "anything else you can honestly give",
  ],
  money:
    "Money is the exchange most people understand, and it is welcome. Rhebe would also love people to see what they already have to give.",

  wishList: { label: "Rhebe's wish list", href: "" },
  wishListSoon: "Rhebe is putting a wish list together.",
  wish: {
    heading: "Always welcome",
    lead: "On the call Rhebe named a few things Rhebe is always happy to receive.",
    items: [
      { text: "Roses, and other flowers." },
      {
        text: "Books. Rhebe keeps a wish list at Fishpond, where Rhebe buys books.",
        /* Fishpond shares a Wishlist by email from inside the account. No public link was found. */
        kept: "The way to see Rhebe's Fishpond wish list goes here: a link if there is one, or the titles themselves.",
      },
      { text: "Book vouchers." },
      { text: "Soap from a maker Rhebe likes.", kept: "The maker's name goes here." },
      { text: "Antipodes, the skincare from Aotearoa New Zealand." },
    ],
    own: "Or come up with your own. You find a way to send it.",
  },

  write: {
    label: "Write to Rhebe",
    address: "",
    subject: "Thumb out: I would like to catch a ride",
    body: "Hi Rhebe,\n\nI would like to catch a ride. In exchange I would like to offer ",
    waiting: "Rhebe's address will be here once Rhebe has confirmed it.",
    note: "This opens your own email. The site sends nothing and keeps nothing.",
    kept: "The address to write to goes here, when Rhebe says which one.",
  },
};
