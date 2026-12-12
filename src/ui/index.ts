// Hệ thống giao diện dùng chung (theo prototype trên nhánh prototype/ui). Màn hình chỉ import từ đây.
// CSS: theme.css (token màu/khoảng cách/chữ, sáng/tối, lớp của các thành phần), nạp một lần ở main.tsx.
export {
  Button,
  FileButton,
  IconButton,
  LinkButton,
  Spinner,
  Tag,
  Toggle,
  type ButtonProps,
  type FileButtonProps,
  type IconButtonProps,
} from './Button'
export { Icon, type IconName } from './Icon'
export { Initials } from './Initials'
export { nameInitials } from './nameInitials'
export {
  Dock,
  Empty,
  ListRow,
  Panel,
  OptionRow,
  Placeholder,
  Screen,
  SectionTitle,
  Segmented,
  TopBar,
  type OptionRowProps,
  type SegmentedOption,
  type TopBarProps,
} from './Layout'
export {
  DateField,
  MoneyField,
  MoneyInput,
  MonthField,
  SearchInput,
  NumberStepperField,
  TextField,
  type DateFieldProps,
  type MoneyFieldProps,
  type MoneyInputProps,
  type MonthFieldProps,
  type SearchInputProps,
  type NumberStepperFieldProps,
  type TextFieldProps,
} from './fields'
export { PlayTimeField, type PlayTimeFieldProps } from './PlayTimeField'
export { QrCode } from './QrCode'
export { QrFullscreen, type QrFullscreenProps } from './QrFullscreen'
export { readQrImage } from './readQrImage'
export { ConfirmDelete, ConfirmSheet, Sheet, type ConfirmDeleteProps, type ConfirmSheetProps, type SheetProps } from './Sheet'
export { ToastProvider } from './ToastProvider'
export { useToast, type ShowToast } from './toastContext'
export { UpdatePrompt } from './UpdatePrompt'
export { SHEET_EXIT_MS, usePresence } from './presence'
export { canGoBack, installHistoryDepth, useGoBack } from './history'
export { installScrollShadow, preventZoom, ScrollToTop } from './viewport'
export {
  formatDate,
  formatDateOf,
  formatDayMonth,
  formatDayMonthOf,
  formatMonth,
  formatNumber,
  formatRelativeTime,
  formatSignedVnd,
  formatTubes,
  formatVnd,
  formatWeekday,
  parseMoneyInput,
} from './format'
export { applyThemePreference, readThemePreference, useThemePreference, type ThemePreference } from './theme'
export { readLocal, removeLocal, writeLocal } from './storage'
export { LIST_BATCH, useIncrementalList } from './incrementalList'
export { MoreLoader } from './MoreLoader'
export { TopBarExtraContext, useTopBarExtra } from './topBarExtra'
