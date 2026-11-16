const toMin = (t) => {
  const [h, m] = String(t).split(':').map(Number)
  return h * 60 + m
}
const toHHMM = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

// Chia 1 ca thành các khung giờ
export const buildSlots = (startTime, endTime, slotMinutes) => {
  const slots = []
  for (let s = toMin(startTime); s + slotMinutes <= toMin(endTime); s += slotMinutes) {
    slots.push({ startTime: toHHMM(s), endTime: toHHMM(s + slotMinutes) })
  }
  return slots
}

export const slotKey = (doctorId, date, startTime) => `${doctorId}-${date}-${String(startTime).slice(0, 5)}`