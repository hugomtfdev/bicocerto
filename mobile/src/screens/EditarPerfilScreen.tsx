import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import WorkerProfileForm from "../components/WorkerProfileForm";
import type { RootStackParamList } from "../navigation/types";

export default function EditarPerfilScreen({ navigation }: NativeStackScreenProps<RootStackParamList, "EditarPerfil">) {
  return <WorkerProfileForm editing onExit={() => navigation.goBack()} />;
}
