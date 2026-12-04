/** The visual editor's save status, and its text in the top bar. */
export type Status = 'loading' | 'idle' | 'dirty' | 'saving' | 'saved' | 'uploading' | 'publishing' | 'published' | 'submitting' | 'submitted' | 'error'
export const STATUS_TEXT: Record<Status, string> = {
  loading: 'Henter siden …',
  idle: '',
  dirty: 'Endringer ikke lagret ennå',
  saving: 'Lagrer utkast …',
  saved: 'Utkast lagret',
  uploading: 'Laster opp bilde …',
  publishing: 'Publiserer …',
  published: 'Publisert',
  submitting: 'Sender til godkjenning …',
  submitted: 'Sendt til godkjenning',
  error: 'Noe gikk galt',
}
