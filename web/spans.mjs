const digits = new Intl.NumberFormat('en-CA', {maximumFractionDigits:1})
const days = n => digits.format(n) + (n === 1 ? ' day' : ' days')

function mount(root) {
  const picks = [...root.querySelectorAll('select')]
  const bars = root.querySelectorAll('.span-row')
  const buttons = root.querySelectorAll('[data-measure]')
  const links = root.querySelector('.span-links')
  let key = 'median'

  function refresh() {
    const rows = picks.map((pick, i) => {
      for (const option of pick.options) option.disabled = option.value === picks[1-i].value
      const {dataset, text, value} = pick.selectedOptions[0]
      return {name:text, href:value, days:Number(dataset[key]), year:Number(dataset.latest.slice(0,4)),
              count:Number(dataset.count), long:Number(dataset.long)}
    })
    const [left, right] = rows
    const diff = Math.abs(Math.round(left.days * 10) - Math.round(right.days * 10)) / 10
    const higher = left.days > right.days ? left : right
    const latest = Math.max(left.year, right.year)
    const median = key === 'median'
    const measure = median ? 'Median' : 'Average'
    root.querySelector('#span-answer').textContent = diff ?
      higher.name + ' by ' + days(diff) : 'Both have the same ' + measure.toLowerCase()
    root.querySelector('#span-detail').textContent = measure + ' days from publication to listed close'
    root.querySelector('#span-reason').textContent = (median ?
      'The median is the middle value.' : 'The average includes every day, so a few long spans can pull it up.') +
      ' The latest closing year here is ' + latest + '.'
    for (const button of buttons) {
      const active = button.dataset.measure === key
      button.setAttribute('aria-pressed', String(active))
      button.toggleAttribute('data-coolcode-action', !active)
    }
    links.replaceChildren()
    rows.forEach((row,i) => {
      const bar = bars[i]
      bar.querySelector('b').textContent = row.name
      bar.querySelector('strong').textContent = days(row.days)
      bar.querySelector('i').style.width = (100 * row.days / Math.max(1, higher.days)) + '%'
      bar.querySelector('small').textContent = digits.format(row.count) + (row.count === 1 ? ' notice' : ' notices') +
        ' · ' + digits.format(row.long) + (row.long === 1 ? ' spans' : ' span') + ' 3,650+ days'
      const link = document.createElement('a')
      link.textContent = row.name + ' notices →'
      link.href = row.href
      links.append(link)
    })
  }
  for (const btn of buttons) btn.onclick = () => {
    if (key === btn.dataset.measure) return
    key = btn.dataset.measure
    refresh()
  }
  for (const select of picks) select.onchange = refresh
  refresh()
  for (const el of root.querySelectorAll('[hidden]')) el.hidden = false
}
const section = document.getElementById('bid-span')
if (section) mount(section)
