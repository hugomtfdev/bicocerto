import { StatusBar } from "expo-status-bar";
import { SinalDePresenca } from "./src/components/Presenca";
import RootNavigation from "./src/navigation";

export default function App() {
  return (
    <>
      <SinalDePresenca />
      <RootNavigation />
      <StatusBar style="auto" />
    </>
  );
}
