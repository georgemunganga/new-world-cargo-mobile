// Example weights for a single packed item. Pricing always comes from the server.
export const parcelPresets = {
  small: {
    initial: 5,
    choices: [
      ["Papers  \u00b7  2 kg", 2],
      ["Shoebox  \u00b7  5 kg", 5],
    ],
  },
  suitcase: {
    initial: 25,
    choices: [
      ["Light  \u00b7  15 kg", 15],
      ["Full  \u00b7  25 kg", 25],
    ],
  },
  container: {
    initial: undefined,
    choices: [
      ["5 tonnes", 5000],
      ["10 tonnes", 10000],
      ["20 tonnes", 20000],
    ],
  },
} as const;
export type ParcelKind = keyof typeof parcelPresets;
