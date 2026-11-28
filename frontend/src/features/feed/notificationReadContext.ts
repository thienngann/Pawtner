import { createContext } from 'react'
import type { Dispatch, SetStateAction } from 'react'

export const NotificationReadContext = createContext<[string[], Dispatch<SetStateAction<string[]>>] | null>(null)
