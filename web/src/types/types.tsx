import type { Category } from "@/components/categoryNavigator";
import { addScaleCorrector } from "framer-motion";
import {TicketPriorityEnum} from "@/enum/ticketPriorityEnum"
export interface UserRolesType {
   ORG_ADMIN: "ORG_ADMIN";
   ORG_WORKER: "ORG_WORKER";
   USER: "USER";
}
export interface UserType {
   access_token: string;
   refresh_token: string;
   expires_in: number;
   refresh_expires_in: number;
   token_type: string;
   not_before_policy: number;
   session_state: string;
   scope: string;
   username: string;
   firstName: string;
   lastName: string;
   email: string;
   role: keyof UserRolesType;
   email_verified: boolean;
   userId: string;
}

export interface FullCategoryReponse {
   id: number
   serviceID: number
   parentID: number | null
   description: string | null
   name: string
   icon: string | null
   color: string | null
   defaultTicketPriority: TicketPriorityEnum
   children: FullCategoryReponse[]
}

export interface UserResponse {
   userID: string
   username: string
   email: string | null
   firstName: string | null
   lastName: string | null
   enabled: boolean
   emailVerified: boolean
   attributes?: Record<string, unknown> | null
   role: string | UserRolesType
}

export interface RegisterForm {
   username?: string;   
   firstname: string;
   lastname: string;      
   email: string;
   password: string;
   repeatPassword?: string;
   contact?: number;
   location?: string;

  
   }   
export interface UserProfileProps {
   first_name?: string;
   last_name?: string;
   email?: string;
   phone_number?: string;
   location?: string;
}


export interface Service {
  id: number
  organizationID: number
  name: string
  description?: string | null
  icon?: string | null
  color?: string | null
  createdAt: string
  children: Category[]
}


export interface Category {
  id: number
  serviceID: number
  parentID?: number | null
  name: string
  description?: string | null
  icon?: string | null
  color?: string | null
  defaultTicketPriority: TicketPriorityEnum
  children?: Category[]
}


export interface Formulario {
    _id: string,
    organizationID: number,
    serviceID: number,
    categoryID: number,
    serviceName: string,
    categoryName: string,
    name: string,
    description: string,
    fieldIDs: string[],
    fields: any | null,
    version: number,
    createdAt: string,
    updatedAt: string,
 
   }



export interface FormularioCreactionProps {
      organizationID: number,
      serviceID: number,
      categoryID: number,
      name: string,
      description: string,
      fieldIDs: string[],
}


export type ticketPriorityTypes =  TicketPriorityEnum.LOW | TicketPriorityEnum.HIGH  | TicketPriorityEnum.CRITICAL | TicketPriorityEnum.MEDIUM;

