import { buildIcs, type IcsEvent } from '../ics'

/**
 * Hand an event to iPhone Calendar: the share sheet where files can be shared, else a download.
 * ponytail: which one works best in the installed app is still a milestone 0 check; adjust once known.
 */
export async function addToCalendar(e: Omit<IcsEvent, 'now'>): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([buildIcs(e)], 'date.ics', { type: 'text/calendar' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch {
      return 'cancelled'
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  return 'downloaded'
}
