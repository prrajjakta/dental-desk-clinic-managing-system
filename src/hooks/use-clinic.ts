import { getRouteApi } from "@tanstack/react-router";

const clinicRoute = getRouteApi("/_authenticated");

/** The signed-in staff member and their clinic. Only for pages inside the clinic layout. */
export function useClinic() {
  const { user, clinic, role, displayName } = clinicRoute.useRouteContext();
  if (!clinic || !role) throw new Error("This account isn't linked to a clinic.");
  return { user, clinic, role, displayName, isOwner: role === "owner" };
}
