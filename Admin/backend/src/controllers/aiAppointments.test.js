import assert from 'node:assert/strict'
import test from 'node:test'
import dayjs from 'dayjs'
import { chatWithAssistant } from './aiController.js'
import { Doctor, WorkShift, Appointment, PatientProfile, SlotHold } from '../models/index.js'
import { sequelize } from '../config/data.js'

test('AI appointment actions enforce ownership, status, confirmation, and reschedule availability', async () => {
  const methods = [
    [Doctor, 'findOne'],
    [WorkShift, 'findAll'],
    [Appointment, 'findAll'],
    [Appointment, 'findOne'],
    [PatientProfile, 'findOne'],
    [SlotHold, 'findAll'],
    [SlotHold, 'destroy'],
  ]
  const originals = methods.map(([model, method]) => [model, method, model[method]])
  const originalTransaction = sequelize.transaction
  const date = dayjs().add(3, 'day').format('YYYY-MM-DD')
  const shift = { id: 77, doctorId: 42, workDate: date, startTime: '10:00:00', endTime: '12:00:00', slotMinutes: 30 }
  const doctor = {
    id: 42,
    consultationFee: 125000,
    clinicAddress: 'Clinic District',
    user: { fullName: 'Doctor A' },
    specialty: { name: 'Cardiology' },
  }
  const appointment = {
    id: 24,
    code: 'APPT-24',
    patientId: 7,
    doctorId: 42,
    appointmentDate: date,
    startTime: '10:00:00',
    endTime: '10:30:00',
    status: 'pending',
    activeSlotKey: `42-${date}-10:00`,
    reason: 'Follow-up',
    doctor,
    profile: { fullName: 'Patient A' },
    async update(values) {
      Object.assign(this, values)
      return this
    },
  }
  let listQuery
  Doctor.findOne = async () => doctor
  WorkShift.findAll = async () => [shift]
  Appointment.findAll = async (options) => {
    if (options.where.patientId !== undefined) {
      listQuery = options.where
      return options.where.patientId === 7 ? [appointment] : []
    }
    return []
  }
  Appointment.findOne = async ({ where }) => (
    Number(where.id) === appointment.id && Number(where.patientId) === appointment.patientId
      ? appointment
      : null
  )
  PatientProfile.findOne = async () => appointment.profile
  SlotHold.findAll = async () => []
  SlotHold.destroy = async () => 0
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } })

  const invoke = async (userId, body, conversationId) => {
    const result = { status: 200, body: null }
    const res = {
      status(code) { result.status = code; return this },
      json(payload) { result.body = payload; return this },
    }
    await chatWithAssistant({
      user: { id: userId },
      body: { conversationId, ...body },
    }, res)
    return result
  }

  try {
    const listed = await invoke(7, { action: 'list_appointments', message: 'List' }, 'ai-appt-list-123')
    assert.equal(listQuery.patientId, 7)
    assert.equal(listed.body.appointments[0].doctorName, 'Doctor A')
    assert.equal(listed.body.appointments[0].facility, 'Clinic District')
    assert.equal(listed.body.appointments[0].profileName, 'Patient A')

    const wrongOwner = await invoke(8, {
      action: 'prepare_cancel',
      appointmentId: appointment.id,
      message: 'Prepare cancel',
    }, 'ai-appt-owner-123')
    assert.equal(wrongOwner.status, 404)
    assert.equal(appointment.status, 'pending')

    const preparedCancel = await invoke(7, {
      action: 'prepare_cancel',
      appointmentId: appointment.id,
      message: 'Prepare cancel',
    }, 'ai-appt-cancel-123')
    assert.equal(preparedCancel.body.confirmationRequired, true)
    assert.equal(preparedCancel.body.pendingAction.appointment.code, 'APPT-24')

    const refusedCancel = await invoke(7, {
      action: 'confirm_cancel',
      appointmentId: appointment.id,
      confirmed: false,
      message: 'Refuse cancel',
    }, 'ai-appt-cancel-123')
    assert.equal(refusedCancel.status, 400)
    assert.equal(appointment.status, 'pending')

    const cancelled = await invoke(7, {
      action: 'confirm_cancel',
      appointmentId: appointment.id,
      confirmed: true,
      message: 'Confirm cancel',
    }, 'ai-appt-cancel-123')
    assert.equal(cancelled.body.operation, 'cancelled')
    assert.equal(appointment.status, 'cancelled')
    assert.equal(appointment.activeSlotKey, null)

    const repeatedCancel = await invoke(7, {
      action: 'confirm_cancel',
      appointmentId: appointment.id,
      confirmed: true,
      message: 'Confirm cancel again',
    }, 'ai-appt-cancel-123')
    assert.equal(repeatedCancel.status, 409)

    const alreadyCancelled = await invoke(7, {
      action: 'prepare_cancel',
      appointmentId: appointment.id,
      message: 'Prepare cancel again',
    }, 'ai-appt-cancelled-state-123')
    assert.equal(alreadyCancelled.status, 409)

    const wrongOwnerReschedule = await invoke(8, {
      action: 'reschedule_slots',
      appointmentId: appointment.id,
      date,
      message: 'Load slots',
    }, 'ai-appt-wrong-owner-reschedule-123')
    assert.equal(wrongOwnerReschedule.status, 404)

    appointment.status = 'pending'
    const pendingBeforeCompletion = await invoke(7, {
      action: 'prepare_cancel',
      appointmentId: appointment.id,
      message: 'Prepare cancel before completed',
    }, 'ai-appt-status-race-123')
    assert.equal(pendingBeforeCompletion.body.confirmationRequired, true)
    appointment.status = 'completed'
    const completedCancel = await invoke(7, {
      action: 'prepare_cancel',
      appointmentId: appointment.id,
      message: 'Prepare cancel completed',
    }, 'ai-appt-completed-123')
    assert.equal(completedCancel.status, 409)
    const changedStatusConfirm = await invoke(7, {
      action: 'confirm_cancel',
      appointmentId: appointment.id,
      confirmed: true,
      message: 'Confirm after status changed',
    }, 'ai-appt-status-race-123')
    assert.equal(changedStatusConfirm.status, 409)
    const completedReschedule = await invoke(7, {
      action: 'reschedule_slots',
      appointmentId: appointment.id,
      date,
      message: 'Load slots',
    }, 'ai-appt-completed-123')
    assert.equal(completedReschedule.status, 409)

    appointment.status = 'confirmed'
    appointment.activeSlotKey = `42-${date}-10:00`
    appointment.startTime = '10:00:00'
    const preparedReschedule = await invoke(7, {
      action: 'prepare_reschedule',
      appointmentId: appointment.id,
      date,
      startTime: '11:00',
      message: 'Prepare reschedule',
    }, 'ai-appt-reschedule-123')
    assert.equal(preparedReschedule.body.confirmationRequired, true)
    assert.equal(preparedReschedule.body.pendingAction.newStartTime, '11:00')

    const rescheduled = await invoke(7, {
      action: 'confirm_reschedule',
      appointmentId: appointment.id,
      date,
      startTime: '11:00',
      confirmed: true,
      message: 'Confirm reschedule',
    }, 'ai-appt-reschedule-123')
    assert.equal(rescheduled.body.operation, 'rescheduled')
    assert.equal(appointment.startTime, '11:00')

    const repeatedReschedule = await invoke(7, {
      action: 'confirm_reschedule',
      appointmentId: appointment.id,
      date,
      startTime: '11:00',
      confirmed: true,
      message: 'Confirm reschedule again',
    }, 'ai-appt-reschedule-123')
    assert.equal(repeatedReschedule.status, 409)
  } finally {
    for (const [model, method, original] of originals) model[method] = original
    sequelize.transaction = originalTransaction
  }
})

test('AI appointment lookup surfaces database errors instead of success-shaped results', async () => {
  const originalFindAll = Appointment.findAll
  Appointment.findAll = async () => { throw new Error('database unavailable') }
  const res = {
    status() { return this },
    json() { throw new Error('unexpected success response') },
  }
  try {
    await assert.rejects(
      chatWithAssistant({
        user: { id: 7 },
        body: { action: 'list_appointments', message: 'List appointments' },
      }, res),
      /database unavailable/
    )
  } finally {
    Appointment.findAll = originalFindAll
  }
})
