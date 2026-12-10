/// <reference types="vite/client" />

// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- augmentation needs an interface
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
}
