import { createContext, useContext } from "react";
import { StyleSheet, type TextProps } from "react-native";
import { tokens } from "./design-tokens.generated";

const { cor, fonte } = tokens;

export const familiasInter = {
  regular: fonte.familia + "-Regular",
  medium: fonte.familia + "-Medium",
  semibold: fonte.familia + "-SemiBold",
  bold: fonte.familia + "-Bold",
};

export const arquivosInter = {
  [familiasInter.regular]: require("../../assets/fonts/Inter-Regular.otf"),
  [familiasInter.medium]: require("../../assets/fonts/Inter-Medium.otf"),
  [familiasInter.semibold]: require("../../assets/fonts/Inter-SemiBold.otf"),
  [familiasInter.bold]: require("../../assets/fonts/Inter-Bold.otf"),
};

const familiasPorPeso: Partial<Record<string, string>> = {
  "400": familiasInter.regular,
  "500": familiasInter.medium,
  "600": familiasInter.semibold,
  "700": familiasInter.bold,
  normal: familiasInter.regular,
  bold: familiasInter.bold,
};

export const FonteInterCarregada = createContext(false);
const textoBase = { color: cor.texto, fontSize: fonte.corpo };

export function useEstiloTexto(style: TextProps["style"]): TextProps["style"] {
  const carregada = useContext(FonteInterCarregada);
  if (!carregada) return [textoBase, style];

  const peso = String(StyleSheet.flatten(style)?.fontWeight ?? "400");
  const fontFamily = familiasPorPeso[peso] ?? familiasInter.regular;
  return [textoBase, style, { fontFamily, fontWeight: "normal" }];
}
