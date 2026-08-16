
export interface UserNotificationsSettingsResponse {
    userID: string
    emailNotificationsEnabled: boolean
    pushNotificationsEnabled: boolean
    messageNotificationsEnabled: boolean
    ticketUpdatesEnabled: boolean
}
export interface UserNotificationsSettingsUpdate {
    emailNotificationsEnabled: boolean | null
    pushNotificationsEnabled: boolean | null
    messageNotificationsEnabled: boolean | null
    ticketUpdatesEnabled: boolean | null
}
