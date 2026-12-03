import 'i18next'
import type { resources } from './i18n'

declare module 'i18next' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- augmentation needs an interface
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: typeof resources
  }
}
