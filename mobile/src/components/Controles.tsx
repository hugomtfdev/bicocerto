import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type PressableProps,
  type TextInputProps,
  type TextProps,
} from "react-native";
import { useEstiloTexto } from "../lib/tipografia";
import { tokens } from "../lib/design-tokens.generated";

export function Texto({ style, ...props }: TextProps) {
  return <Text {...props} style={useEstiloTexto(style)} />;
}

export function CampoTexto({ style, onFocus, onBlur, ...props }: TextInputProps) {
  const [focado, setFocado] = useState(false);
  const tipografia = useEstiloTexto(style);

  return (
    <TextInput
      placeholderTextColor={tokens.cor.secundario}
      {...props}
      onFocus={(event) => {
        setFocado(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocado(false);
        onBlur?.(event);
      }}
      style={[tipografia, focado && styles.foco]}
    />
  );
}

export function Acao({ style, onFocus, onBlur, ...props }: PressableProps) {
  const [focada, setFocada] = useState(false);

  return (
    <Pressable
      {...props}
      onFocus={(event) => {
        setFocada(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocada(false);
        onBlur?.(event);
      }}
      style={(state) => [typeof style === "function" ? style(state) : style, focada && styles.foco]}
    />
  );
}

const styles = StyleSheet.create({
  foco: {
    outlineColor: tokens.cor.petroleo,
    outlineWidth: tokens.foco.espessura,
    outlineOffset: tokens.foco.distancia,
  },
});
