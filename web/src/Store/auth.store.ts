import {create} from 'zustand'
import { persist } from 'zustand/middleware'
import { Loguin ,RegisterUser} from '../Services/AuthService';

import { type UserType } from '@/types/types';
import { type RegisterForm } from '@/types/types';
interface AuthState {
    isAuthenticated: boolean;
    isLoading: boolean;
    setIsAuthenticated: (value: boolean) => void;
    setIsLoading: (loading: boolean) => void;
      AuthenticateUser: (email: string, password: string) => Promise<boolean>;
    RegisterUser: (form: RegisterForm) => Promise<boolean>;
    user: UserType | null;
    setUser: (user: UserType | null) => void;
}

// TODO implementar o http only 

const useAuthStore = create<AuthState>()(
   // persist(
        (set) => ({
            isAuthenticated: false,
            user: null,
            isLoading: true,
            setIsAuthenticated: (value) => set({ isAuthenticated: value }),
            setUser: (user) => set({ user }),
            setIsLoading: (value) => set({ isLoading: value }),

            AuthenticateUser: async (userName: string, password: string) => {
                set({ isLoading: true })

                try {
                    const user = await Loguin(userName, password)

                    if (user !== null) {
                        set({ isAuthenticated: true, user: user as UserType })
                        return true
                    } else {
                        set({ isAuthenticated: false, user: null })
                        return false
                    }
                } catch (error) {
                    console.log('fetchAuthenticatedUser error ', error)
                    set({ isAuthenticated: false, user: null })
                    return false
                } finally {
                    set({ isLoading: false })
                }
            },
            RegisterUser: async (form: RegisterForm) => {
                set({ isLoading: true })
                try {
                   
                    const success = await RegisterUser(form);
                    if (success) {
                        console.log('Registration successful');
                        // autenticar user
                        return true;
                    } else {
                        return false;
                    }
                } catch (error) {
                    console.log('RegisterUser error ', error)
                    return false
                } finally {
                    set({ isLoading: false })
                }
            }
        }
    )
)

export default useAuthStore

