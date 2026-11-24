import type { UserRole } from "./types";
const HOME_BY_ROLE: Record<UserRole, string> = {
  trabalhador: "/painel",
  contratante: "/trabalhadores",
};
export function homeForRole(role: UserRole) { return HOME_BY_ROLE[role]; }
