import * as i18n from "@solid-primitives/i18n"
import { createResource, createSignal } from "solid-js"
export { i18n }

// glob search by Vite
const langs = import.meta.glob("~/lang/*/index.json", {
  eager: true,
  import: "lang",
})

// glob search for all entry.ts files
const entryModules = import.meta.glob<{ dict: RawDictionary }>(
  "~/lang/*/entry.ts",
)

// all available languages
export const languages = Object.keys(langs).map((langPath) => {
  const langCode = langPath.split("/")[3]
  const langName = langs[langPath] as string
  return { code: langCode, lang: langName }
})

// determine browser's default language
const userLang = (navigator.language || "en").toLowerCase()
export const defaultLang =
  languages.find((lang) => lang.code.toLowerCase() === userLang)?.code ||
  languages.find(
    (lang) => lang.code.toLowerCase().split("-")[0] === userLang.split("-")[0],
  )?.code ||
  "en"

// 旧自定义构建只包含英文，SwitchLanguage 在登录页可能把 localStorage.lang
// 错误写成 "en"。首次进入新构建时做一次迁移：若浏览器语言不是英文且当前存的
// 是 "en"，清掉该值，让页面恢复按浏览器语言显示。之后用户手动选英文不会再被覆盖。
const I18N_FALLBACK_MARKER = "openlist_i18n_fallback_v1"
try {
  if (!localStorage.getItem(I18N_FALLBACK_MARKER)) {
    if (localStorage.getItem("lang") === "en" && !userLang.startsWith("en")) {
      localStorage.removeItem("lang")
    }
    localStorage.setItem(I18N_FALLBACK_MARKER, "1")
  }
} catch {
  // localStorage 不可用时忽略
}

// Get initial language from localStorage or fallback to defaultLang
export let initialLang = localStorage.getItem("lang") ?? defaultLang

if (!languages.some((lang) => lang.code === initialLang)) {
  initialLang = defaultLang
}

// Type imports
// use `type` to not include the actual dictionary in the bundle
import type * as en from "~/lang/en/entry"

export type Lang = keyof typeof langs
export type RawDictionary = typeof en.dict
export type Dictionary = i18n.Flatten<RawDictionary>

// English dictionary cache for fallback
let enDictCache: Dictionary | null = null

const fetchEnDict = async (): Promise<Dictionary> => {
  if (!enDictCache) {
    const dict: RawDictionary = (await import("~/lang/en/entry")).dict
    enDictCache = i18n.flatten(dict)
  }
  return enDictCache
}

// Fetch and flatten the dictionary, with English fallback
const fetchDictionary = async (locale: Lang): Promise<Dictionary> => {
  try {
    const dict: RawDictionary = (await import(`~/lang/${locale}/entry.ts`)).dict
    const flatDict = i18n.flatten(dict)

    // If not English, merge with English as fallback (English keys underneath, locale on top)
    if (locale !== "en") {
      const enDict = await fetchEnDict()
      return { ...enDict, ...flatDict } as Dictionary
    }

    return flatDict
  } catch (err) {
    console.error(`Error loading dictionary for locale: ${locale}`, err)
    // Fallback to English if the requested locale fails to load
    if (locale !== "en") {
      return await fetchEnDict()
    }
    throw new Error(`Failed to load dictionary for ${locale}`)
  }
}

// Signals to track current language and dictionary state
export const [currentLang, setCurrentLang] = createSignal<Lang>(initialLang)

export const [dict] = createResource(currentLang, fetchDictionary)
