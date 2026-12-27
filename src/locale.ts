import { getLocales } from 'expo-localization'
import { languageFor, translate } from './strings'

let selected = languageFor(getLocales()[0]?.languageCode)
export const language = () => selected
export function refreshLanguage(code?: string | null) {
  selected = languageFor(code)
}
export const t = (text: string) => translate(text, language())
