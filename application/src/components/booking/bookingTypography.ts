import type { TextStyle } from "react-native";

export const bookingTypography = {
  pageTitle: {
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "700",
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  secondary: {
    fontSize: 12,
    lineHeight: 17,
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  caption: {
    fontSize: 11,
    lineHeight: 15,
  },
  amount: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "800",
  },
  button: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
} satisfies Record<string, TextStyle>;
