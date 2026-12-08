export function timeAgo(isoDate: string): string {
  const minutes = Math.max(0, (Date.now() - new Date(isoDate).getTime()) / 60000)
  const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`
  let distance: string
  if (minutes < 1) distance = 'less than a minute'
  else if (minutes < 2) distance = '1 minute'
  else if (minutes < 45) distance = plural(Math.round(minutes), 'minute')
  else if (minutes < 90) distance = 'about 1 hour'
  else if (minutes < 1440) distance = `about ${plural(Math.round(minutes / 60), 'hour')}`
  else if (minutes < 2520) distance = '1 day'
  else if (minutes < 30 * 1440) distance = plural(Math.round(minutes / 1440), 'day')
  else if (minutes < 365 * 1440) distance = plural(Math.round(minutes / (30 * 1440)), 'month')
  else distance = `about ${plural(Math.round(minutes / (365 * 1440)), 'year')}`
  return `${distance} ago`
}
