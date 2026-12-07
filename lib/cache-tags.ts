export const messTags = {
  meals: (messId: string) => `mess:${messId}:meals`,
  members: (messId: string) => `mess:${messId}:members`,
  bazar: (messId: string) => `mess:${messId}:bazar`,
  money: (messId: string) => `mess:${messId}:money`,
  history: (messId: string) => `mess:${messId}:history`,
  alerts: (messId: string, userId: string) => `mess:${messId}:alerts:${userId}`,
  messAlerts: (messId: string) => `mess:${messId}:alerts`,
} as const;
