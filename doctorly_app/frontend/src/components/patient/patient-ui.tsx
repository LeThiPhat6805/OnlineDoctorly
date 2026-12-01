import type { ComponentProps } from 'react'
import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

type PatientStateKind = 'loading' | 'empty' | 'error'
type PatientButtonTone = 'primary' | 'secondary'

interface PatientButtonProps extends Omit<ComponentProps<typeof Button>, 'variant'> {
  tone?: PatientButtonTone
}

export const patientControlClassName =
  'min-h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#1F2937] outline-none transition focus-visible:border-[#0D8F68] focus-visible:ring-2 focus-visible:ring-[#0D8F68]/20 disabled:cursor-not-allowed disabled:bg-[#F7F9FA] disabled:text-[#6B7280]'

export const patientPrimaryButtonClassName =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0D8F68] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0B7550] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D8F68]/30 disabled:cursor-not-allowed disabled:opacity-60'

export const patientSecondaryButtonClassName =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-semibold text-[#1F2937] transition hover:border-[#0D8F68]/40 hover:bg-[#EAFBF4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D8F68]/30 disabled:cursor-not-allowed disabled:opacity-60'

interface PatientStateProps {
  kind: PatientStateKind
  title: string
  description?: string
  className?: string
  headingLevel?: 'h1' | 'h2'
}

export function PatientPageTitle({ className, ...props }: ComponentProps<'h1'>) {
  return (
    <h1
      className={cn('text-2xl font-bold tracking-tight text-[#1F2937] sm:text-3xl', className)}
      {...props}
    />
  )
}

export function PatientCard({ className, ...props }: ComponentProps<typeof Card>) {
  return (
    <Card
      className={cn('gap-0 rounded-2xl border border-[#E5E7EB] bg-white py-0 text-[#1F2937] shadow-sm ring-0', className)}
      {...props}
    />
  )
}

export function PatientButton({ tone = 'primary', className, ...props }: PatientButtonProps) {
  const toneClassName = tone === 'primary'
    ? patientPrimaryButtonClassName
    : patientSecondaryButtonClassName

  return (
    <Button
      {...props}
      variant={tone === 'primary' ? 'default' : 'outline'}
      className={cn(
        'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D8F68]/30 disabled:cursor-not-allowed disabled:opacity-60',
        toneClassName,
        className
      )}
    />
  )
}

export function PatientInput({ className, ...props }: ComponentProps<typeof Input>) {
  return (
    <Input
      {...props}
      className={cn(
        patientControlClassName,
        className
      )}
    />
  )
}

export function PatientState({ kind, title, description, className, headingLevel = 'h2' }: PatientStateProps) {
  const Icon = kind === 'loading' ? LoaderCircle : kind === 'error' ? AlertCircle : Inbox
  const isError = kind === 'error'
  const Heading = headingLevel

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`flex min-h-32 flex-col items-center justify-center gap-2 rounded-2xl border px-5 py-8 text-center ${
        isError
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-[#E5E7EB] bg-white text-[#6B7280]'
      } ${className || ''}`}
    >
      <Icon className={`h-5 w-5 ${kind === 'loading' ? 'animate-spin' : ''}`} aria-hidden="true" />
      <Heading className="font-semibold">{title}</Heading>
      {description && <p className="max-w-xl text-sm">{description}</p>}
    </div>
  )
}


