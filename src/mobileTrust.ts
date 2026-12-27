import AsyncStorage from '@react-native-async-storage/async-storage'
import { configuredDirectories } from './directories'
export const trustProviders = configuredDirectories(AsyncStorage)
