import Keycloak from "keycloak-js";
import useAuthStore from "@/Store/auth.store";
import { type UserType } from "@/types/types";

const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_BASE_URL,
  realm: import.meta.env.VITE_KEYCLOAK_REALM,
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
});

function extractUserFromKeycloak(): UserType {
  const parsed = keycloak.tokenParsed as any;
  let userRole = "USER";
  if (parsed?.groups && Array.isArray(parsed.groups)) {
    const validRoles = parsed.groups.filter(
      (g: string) =>
        !g.startsWith("default-roles") &&
        !g.includes("offline_access") &&
        !g.includes("uma_authorization")
    );

    if (validRoles.length > 1) {
      userRole = validRoles.find((r: string) => r !== "USER") ?? validRoles[0];
    } else if (validRoles.length === 1) {
      userRole = validRoles[0];
    }
  }

  return {
    access_token: keycloak.token ?? "",
    refresh_token: keycloak.refreshToken ?? "",
    expires_in: parsed?.exp ?? 0,
    refresh_expires_in: 0,
    token_type: "Bearer",
    not_before_policy: 0,
    session_state: parsed?.session_state ?? "",
    scope: parsed?.scope ?? "",
    username: parsed?.preferred_username,
    firstName: parsed?.given_name,
    lastName: parsed?.family_name,
    email: parsed?.email,
    role: userRole as any,
    email_verified: parsed?.email_verified,
    userId: parsed?.sub,
  };
}

function syncAuthStoreFromKeycloak() {
  const { setIsAuthenticated, setUser } = useAuthStore.getState();

  if (keycloak.authenticated && keycloak.token) {
    setIsAuthenticated(true);
    setUser(extractUserFromKeycloak());
  } else {
    setIsAuthenticated(false);
    setUser(null);
  }
}

async function clearSessionAndLogin() {
  const { setIsAuthenticated, setUser } = useAuthStore.getState();
  setIsAuthenticated(false);
  setUser(null);
  await keycloak.login();
}

export const keycloakReady = keycloak
  .init({
    onLoad: "login-required",
    checkLoginIframe: false,
    pkceMethod: "S256",
  })
  .then(async (authenticated) => {
    if (!authenticated) {
      await keycloak.login();
      return false;
    }

    syncAuthStoreFromKeycloak();

    keycloak.onTokenExpired = async () => {
      alert("Your session is about to expire. Attempting to refresh...");
      try {
        await keycloak.updateToken(30);
        syncAuthStoreFromKeycloak();
      } catch (error) {
        console.error("Keycloak token refresh failed on expiration:", error);
        await clearSessionAndLogin();
      }
    };

    keycloak.onAuthRefreshError = async () => {
      console.error("Keycloak onAuthRefreshError triggered");
      await clearSessionAndLogin();
    };

    keycloak.onAuthLogout = () => {
      const { setIsAuthenticated, setUser } = useAuthStore.getState();
      setIsAuthenticated(false);
      setUser(null);
    };

    return true;
  });

export async function getValidAccessToken(minValidity = 30): Promise<string> {
  if (!keycloak.authenticated) {
    await clearSessionAndLogin();
    throw new Error("User is not authenticated");
  }

  try {
    await keycloak.updateToken(minValidity);
    syncAuthStoreFromKeycloak();

    if (!keycloak.token) {
      throw new Error("Missing access token after refresh");
    }
    
    return keycloak.token;
  } catch (error) {
    console.error("Failed to refresh access token:", error);
    await clearSessionAndLogin();
    throw error;
  }
}

export default keycloak;