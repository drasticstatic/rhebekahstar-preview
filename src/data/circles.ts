/*
 * The groups that travel alongside. Their names are here because Christopher
 * asked for a line saying they exist. There is no link: the way in is Rhebe's
 * to give, one person at a time.
 */
export const circles: {
  confirmed: boolean;
  heading: string;
  lead: string;
  groups: { name: string; where: string }[];
  wayIn: string;
} = {
  confirmed: false,
  heading: "Fellow travellers",
  lead: "Two groups travel alongside.",
  groups: [
    { name: "Missionaries of Magic", where: "on WhatsApp" },
    { name: "Dreamscapers Adventures United", where: "on WhatsApp" },
  ],
  wayIn: "There is no link here. Ask Rhebe for the way in.",
};
