import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { arquivosInter, FonteInterCarregada } from "./src/lib/tipografia";
import RootNavigation from "./src/navigation";

export default function App() {
  const [interCarregada] = useFonts(arquivosInter);

  return (
    <FonteInterCarregada.Provider value={interCarregada}>
      <RootNavigation />
      <StatusBar style="dark" />
    </FonteInterCarregada.Provider>
  );
}
