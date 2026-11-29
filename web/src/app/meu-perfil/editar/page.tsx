"use client";

import { useRouter } from "next/navigation";
import WorkerProfileForm from "@/components/worker-profile-form";

export default function EditWorkerPage() {
  const router = useRouter();
  return <main className="mx-auto w-full max-w-3xl p-4">
    <h1 className="mb-4 text-3xl font-bold text-petroleo">Editar meu perfil</h1>
    <WorkerProfileForm editing onExit={() => router.push("/meu-perfil")} />
  </main>;
}
