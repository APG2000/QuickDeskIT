import { Camera, User } from 'lucide-react';
import React from 'react'
import { Input } from './ui/input';
import type { UseMutationResult } from '@tanstack/react-query';


interface ProfilePicProps {
  imageSrc: string | null;
  isError: boolean;
  updateProfileMutation?: UseMutationResult<any, any, any, any>;
  handleProfilePicUpdate?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}
export default function ProfilePic({ imageSrc, isError, updateProfileMutation, handleProfilePicUpdate }: ProfilePicProps) {
    return (
     <div className='relative rounded-2xl w-65 h-65 flex items-center justify-center border border-border'>
            
              {imageSrc ? (
                <img
                  src={imageSrc}
                  alt="Profile Picture"
                  className='rounded-2xl object-cover w-full h-full'
                />
              ) : isError ? (
                <User className='w-24 h-24 text-gray-400' />
              ) : (
                <User className='w-24 h-24' />
              )}

              {updateProfileMutation?.isPending && (
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center rounded-2xl">
                </div>
              )}

              {updateProfileMutation !== undefined && (
                  <div className="absolute bottom-2 right-2">
                                <label
                                  title="Change Profile Picture"
                                  className="bg-chart-1 dark:bg-orange-500 rounded-2xl p-2 shadow-md cursor-pointer hover:scale-110 transition-all flex items-center justify-center border-2 border-white/80"
                                  style={{ minWidth: 40, minHeight: 40 }}
                                >
                                  {updateProfileMutation?.isPending ? (
                                    <svg className="animate-spin h-6 w-6 text-white" fill="none" viewBox="0 0 24 24">
                                      <circle
                                        className="opacity-25"
                                        cx="12"
                                        cy="12"
                                        r="10"
                                        stroke="currentColor"
                                        strokeWidth="4"
                                      />
                                      <path
                                        className="opacity-75"
                                        fill="currentColor"
                                        d="M4 12a8 8 0 018-8v8z"
                                      />
                                    </svg>
                                  ) : (
                                    <Camera className="text-white h-6 w-6" />
                                  )}

                                  <Input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleProfilePicUpdate}
                                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                                  />
                                </label>
                    </div> 

              )}
         
              
            </div>
  )
}
