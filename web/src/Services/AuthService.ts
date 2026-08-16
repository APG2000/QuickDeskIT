const API_URL = import.meta.env.VITE_API_URL
const KEYCLOAK_BASE_URL = import.meta.env.VITE_KEYCLOAK_BASE_URL
const KEYCLOAK_REALM = import.meta.env.VITE_KEYCLOAK_REALM
const KEYCLOAK_CLIENT_ID = import.meta.env.VITE_KEYCLOAK_CLIENT_ID

import { type UserType,type RegisterForm ,type UserProfileProps} from '@/types/types';


 interface TokenResponse {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    refresh_expires_in: number;
    token_type: string;
    not_before_policy: number;
    session_state: string;
    scope: string;
  }

const auth_base_url = `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect`;
const userinfo_url = `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/userinfo`;
const users_base_url = `${KEYCLOAK_BASE_URL}/admin/realms/${KEYCLOAK_REALM}/users`;

 export const Loguin = async (email: string, password: string) => {
    try {
      const params = new URLSearchParams();
      params.append("client_id", KEYCLOAK_CLIENT_ID);
      params.append("grant_type", "password");
      params.append("username", email);
      params.append("password", password);
      params.append("scope", "openid profile email roles");
      console.log("Login form submitted:", { email, password });
      
      const res = await fetch(`${auth_base_url}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params,
      });

      if (!res.ok) {
        console.error("Login failed with status:", res.status);
        const errorText = await res.text();
        console.error("Error response:", errorText);
        return null;
      }

      const data: TokenResponse = await res.json();
      console.log("Token response data:", data);
      if (data && data.access_token) {
        const userInfo = await getuserinfo(data);
        return userInfo;
      }
    } catch (error) {
      console.error("Login error:", error);
    throw error
    }
  };

    export const getuserinfo = async (token: TokenResponse   ) => {
      try {
        const res = await fetch(userinfo_url, {
          method: "GET",
          headers: { "Authorization": `Bearer ${token.access_token}` },
        });
  
      
        if (!res.ok) {
          console.error("UserInfo request failed with status:", res.status);
          const errorText = await res.text();
          console.error("Error response:", errorText);
          return null;
        }
  
        const data = await res.json();
        //console.log("UserInfo data:", data);

        // Extrair role dos groups (vem como array)
        let userRole: string = "USER"; // default
        if (data.groups && Array.isArray(data.groups)) {
          // Filtrar roles válidas (ignorar default-roles)
          const validRoles = data.groups.filter((group: string) => 
            !group.startsWith("default-roles") && 
            !group.includes("offline_access") && 
            !group.includes("uma_authorization")
          );
          
          if (validRoles.length > 0) {
            userRole = validRoles[0]; // Pegar a primeira role válida
          }
        }

        const userInfo: UserType = {
          ...token,
          username: data.preferred_username,
          firstName: data.given_name,
          lastName: data.family_name,
          email: data.email,
          role: userRole as any,
          email_verified: data.email_verified,
          userId: data.sub
        };
  
        //console.log("Final userInfo with role:", userInfo);
        return userInfo;
  
      
      } catch (error) {
        //console.error("Get user info error:", error);
        throw error
      }
    }

    export const getuserinfoFromToken = async (token:String  ) => {
      try {
        const res = await fetch(userinfo_url, {
          method: "GET",
          headers: { "Authorization": `Bearer ${token}` },
        });
  
      
        if (!res.ok) {
          console.error("UserInfo request failed with status:", res.status);
          const errorText = await res.text();
          console.error("Error response:", errorText);
          return null;
        }
  
        const data = await res.json();

        let userRole: string = ""
        if (data.groups && Array.isArray(data.groups)) {
          // Filtrar roles válidas (ignorar default-roles)
          const validRoles = data.groups.filter((group: string) => 
            !group.startsWith("default-roles") && 
            !group.includes("offline_access") && 
            !group.includes("uma_authorization")
          );
          
          if (validRoles.length > 1) {
            
            userRole = validRoles.filter(role => role !== "USER")[0];
          
          }else{
            userRole=validRoles[0];
          }
        }

        const userInfo: UserType = {
          username: data.preferred_username,
          firstName: data.given_name,
          lastName: data.family_name,
          email: data.email,
          role: userRole as any,
          email_verified: data.email_verified,
          userId: data.sub,
          access_token: token,  
          refresh_token: '',
          expires_in: 0,
          refresh_expires_in: 0,
          token_type: 'Bearer',
          not_before_policy: 0,
          session_state: '',
          scope: ''
        };
        return userInfo;
        
      
      } catch (error) {
        console.error("Get user info error:", error);
        throw error
      }
    }


export const RegisterUser = async (form: RegisterForm) => {

    try {

      const payload = {
        username: form.firstname,
        email: form.email,
        firstName: form.firstname,
        lastName: form.lastname,
        enabled: true,
        emailVerified: false,
        password: form.password, 
        role:"USER" 
      };
      const final_url = `${API_URL}/users/create`;
      const res = await fetch(final_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // console.log("Registration payload:", payload);
      if (!res.ok) {
         const errorText = await res.text();
         console.error("Error response:", errorText);
        return false;
      }
      return true;
    } catch (error) {
      console.error("Registration error:", error);
      throw error
    }
  }

  export const UpdateUserProfile = async (userId: string, updatedData: UserProfileProps) => {
    const url = `${users_base_url}/update_user/${userId}`;
    const payload = {
      ...updatedData,
      "userId": userId
    };
    //console.log("Update payload:", payload);
    try { 
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errorText = await res.text();
        console.error("Error response:", errorText);
        return false;
      }
      return true;
    } catch (error) {
      console.error("Update user profile error:", error);
      throw error
    }






    
  }