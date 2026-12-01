import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { PatientButton, PatientCard, patientControlClassName } from '@/components/patient/patient-ui'

interface PatientDatePickerProps {
  value: string
  availableDates: string[]
  onConfirm: (date: string) => void
  disabled?: boolean
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const WEEKDAY_NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const MONTHS = Array.from({ length: 12 }, (_, month) => ({
  value: month,
  label: new Intl.DateTimeFormat('vi-VN', { month: 'long' }).format(new Date(2020, month, 1)),
}))

function parseDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return null

  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

function dateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatLongDate(value: string) {
  const date = parseDate(value)
  return date
    ? new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date)
    : 'Chưa chọn ngày'
}

function formatShortDate(date: Date) {
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(date)
}

export default function PatientDatePicker({ value, availableDates, onConfirm, disabled = false }: PatientDatePickerProps) {
  const [open, setOpen] = useState(false)
  const [draftDate, setDraftDate] = useState(value)
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initialDate = parseDate(value) || new Date()
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1)
  })

  const now = new Date()
  const today = dateKey(now)
  const currentYear = now.getFullYear()
  const lastYear = currentYear + 5
  const years = Array.from({ length: 6 }, (_, index) => currentYear + index)
  const availableDateSet = useMemo(
    () => new Set(availableDates.map((date) => date.slice(0, 10))),
    [availableDates]
  )

  const canGoToPreviousMonth = visibleMonth.getFullYear() > currentYear || visibleMonth.getMonth() > 0
  const canGoToNextMonth = visibleMonth.getFullYear() < lastYear || visibleMonth.getMonth() < 11

  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear()
    const month = visibleMonth.getMonth()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const leadingDays = (new Date(year, month, 1).getDay() + 6) % 7
    const cellCount = Math.ceil((leadingDays + daysInMonth) / 7) * 7

    return Array.from({ length: cellCount }, (_, index) => {
      const date = new Date(year, month, index - leadingDays + 1)
      return {
        date,
        key: dateKey(date),
        inCurrentMonth: date.getMonth() === month,
      }
    })
  }, [visibleMonth])

  const quickDates = useMemo(
    () => Array.from({ length: 7 }, (_, offset) => {
      const date = new Date()
      date.setDate(date.getDate() + offset)
      return {
        date,
        key: dateKey(date),
        label: offset === 0 ? 'Hôm nay' : offset === 1 ? 'Ngày mai' : WEEKDAY_NAMES[date.getDay()],
      }
    }),
    // Generate local calendar days once for this open component instance.
    []
  )

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const initialDate = value >= today && availableDateSet.has(value)
        ? value
        : availableDates.find((date) => date.slice(0, 10) >= today) || ''
      const parsedDate = parseDate(initialDate)
      const monthDate = parsedDate || new Date()
      setDraftDate(initialDate)
      setVisibleMonth(new Date(monthDate.getFullYear(), monthDate.getMonth(), 1))
    }
    setOpen(nextOpen)
  }

  const selectDraftDate = (key: string) => {
    setDraftDate(key)
    const selectedDate = parseDate(key)
    if (selectedDate) setVisibleMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1))
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label="Chọn ngày khám"
          aria-haspopup="dialog"
          aria-expanded={open}
          className={`${patientControlClassName} flex items-center justify-between gap-3 text-left font-normal`}
        >
          <span className={value ? 'text-[#1F2937]' : 'text-[#9CA3AF]'}>
            {value ? formatLongDate(value) : 'Chọn ngày'}
          </span>
          <CalendarDays className="h-4 w-4 shrink-0 text-[#0D8F68]" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-0 text-[#1F2937] shadow-xl sm:max-w-4xl"
      >
        <DialogHeader className="border-b border-[#E5E7EB] p-5 sm:p-6">
          <DialogTitle className="text-xl font-bold text-[#1F2937]">Chọn ngày khám</DialogTitle>
          <DialogDescription className="text-sm text-[#6B7280]">
            Chọn ngày bác sĩ còn lịch trống. Ngày đã qua hoặc không có lịch sẽ không khả dụng.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 p-4 sm:p-6 md:grid-cols-[minmax(0,1.3fr)_minmax(220px,0.7fr)]">
          <PatientCard className="p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <button
                type="button"
                aria-label="Tháng trước"
                disabled={!canGoToPreviousMonth}
                onClick={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] text-[#4B5563] transition hover:bg-[#EAFBF4] hover:text-[#075744] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D8F68]/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
                <select
                  aria-label="Chọn tháng"
                  value={visibleMonth.getMonth()}
                  onChange={(event) => setVisibleMonth((month) => new Date(month.getFullYear(), Number(event.target.value), 1))}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-[#E5E7EB] bg-white px-2 text-sm font-semibold capitalize text-[#1F2937] outline-none focus-visible:border-[#0D8F68] focus-visible:ring-2 focus-visible:ring-[#0D8F68]/20"
                >
                  {MONTHS.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <select
                  aria-label="Chọn năm"
                  value={visibleMonth.getFullYear()}
                  onChange={(event) => setVisibleMonth((month) => new Date(Number(event.target.value), month.getMonth(), 1))}
                  className="h-10 w-20 shrink-0 rounded-xl border border-[#E5E7EB] bg-white px-2 text-sm font-semibold text-[#1F2937] outline-none focus-visible:border-[#0D8F68] focus-visible:ring-2 focus-visible:ring-[#0D8F68]/20"
                >
                  {years.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </div>
              <button
                type="button"
                aria-label="Tháng sau"
                disabled={!canGoToNextMonth}
                onClick={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] text-[#4B5563] transition hover:bg-[#EAFBF4] hover:text-[#075744] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D8F68]/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((day) => (
                <span key={day} className="py-2 text-xs font-semibold text-[#6B7280]">{day}</span>
              ))}
              {calendarDays.map(({ date, key, inCurrentMonth }) => {
                const isToday = key === today
                const isSelected = key === draftDate
                const isPast = key < today
                const isAvailable = inCurrentMonth && !isPast && availableDateSet.has(key)

                return (
                  <button
                    type="button"
                    key={key}
                    disabled={!isAvailable}
                    aria-label={formatLongDate(key)}
                    aria-pressed={isSelected}
                    title={!inCurrentMonth ? 'Ngày ngoài tháng hiện tại' : isPast ? 'Không thể chọn ngày trong quá khứ' : !isAvailable ? 'Bác sĩ chưa có lịch trống ngày này' : undefined}
                    onClick={() => selectDraftDate(key)}
                    className={`mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-sm font-medium transition sm:h-11 sm:w-11 ${
                      !inCurrentMonth
                        ? 'cursor-default text-[#D1D5DB]'
                        : isSelected
                            ? 'bg-[#0D8F68] text-white shadow-sm hover:bg-[#0B7550]'
                            : isToday
                              ? 'bg-[#EAFBF4] text-[#075744] ring-1 ring-[#0D8F68]/40 hover:bg-[#D5F5E7]'
                              : isPast || !isAvailable
                                ? 'cursor-not-allowed text-[#C4C9D0]'
                                : 'text-[#1F2937] hover:bg-[#EAFBF4]'
                    }`}
                  >
                    {date.getDate()}
                  </button>
                )
              })}
            </div>
          </PatientCard>

          <div className="space-y-4">
            <PatientCard className="p-4 sm:p-5">
              <div className="flex items-center gap-2 text-[#0D8F68]">
                <CalendarDays className="h-4 w-4" />
                <p className="text-sm font-semibold">Ngày đã chọn</p>
              </div>
              <p className="mt-3 text-lg font-bold capitalize text-[#1F2937]">{formatLongDate(draftDate)}</p>
              {draftDate && <p className="mt-1 text-sm text-[#6B7280]">{formatShortDate(parseDate(draftDate) || new Date())}</p>}
            </PatientCard>

            <PatientCard className="p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-[#1F2937]">Chọn nhanh</h3>
              <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-1">
                {quickDates.map(({ date, key, label }) => {
                  const isAvailable = key >= today && availableDateSet.has(key)
                  const isSelected = key === draftDate
                  return (
                    <button
                      type="button"
                      key={key}
                      disabled={!isAvailable}
                      aria-pressed={isSelected}
                      onClick={() => selectDraftDate(key)}
                      className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                        isSelected
                          ? 'border-[#0D8F68] bg-[#EAFBF4] font-semibold text-[#075744]'
                          : isAvailable
                            ? 'border-[#E5E7EB] text-[#4B5563] hover:border-[#0D8F68]/50 hover:bg-[#F7F9FA]'
                            : 'cursor-not-allowed border-[#E5E7EB] bg-[#F7F9FA] text-[#C4C9D0]'
                      }`}
                    >
                      <span>{label}</span>
                      <span className="text-xs">{formatShortDate(date)}</span>
                    </button>
                  )
                })}
              </div>
              {!availableDates.length && <p className="mt-3 text-xs text-[#6B7280]">Chưa có ngày nào còn lịch trống.</p>}
            </PatientCard>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#E5E7EB] bg-[#F7F9FA] p-4 sm:flex-row sm:justify-end sm:px-6">
          <DialogClose asChild>
            <PatientButton type="button" tone="secondary" className="w-full sm:w-auto">Hủy bỏ</PatientButton>
          </DialogClose>
          <PatientButton
            type="button"
            disabled={!draftDate || draftDate < today || !availableDateSet.has(draftDate)}
            onClick={() => {
              if (!draftDate) return
              onConfirm(draftDate)
              setOpen(false)
            }}
            className="w-full sm:w-auto"
          >
            Xác nhận ngày
          </PatientButton>
        </div>
      </DialogContent>
    </Dialog>
  )
}
