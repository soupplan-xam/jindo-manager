import { useEffect, useState } from 'react'
import { toISO } from './logic.js'

// 오늘 날짜 — 창을 밤새 켜 두거나 폰에서 다시 열어도 날짜가 바뀌면 따라온다
export default function useToday() {
  const [today, setToday] = useState(() => toISO(new Date()))
  useEffect(() => {
    const on = () => setToday(toISO(new Date()))
    const t = setInterval(on, 30000)
    document.addEventListener('visibilitychange', on)
    window.addEventListener('focus', on)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', on); window.removeEventListener('focus', on) }
  }, [])
  return today
}
