import assert from 'node:assert/strict'
import test from 'node:test'
import dayjs from 'dayjs'
import { chatWithAssistant } from './aiController.js'
import { Doctor, WorkShift, Appointment, PatientProfile, SlotHold } from '../models/index.js'
import { sequelize } from '../config/data.js'

test('AI booking requires confirmation, consumes a valid hold once, and rejects expired or busy slots', async () => {
  const methods = [
    [Doctor, 'findOne'], [Doctor, 'findAll'],
    [WorkShift, 'findAll'], [WorkShift, 'findOne'],
    [Appointment, 'findAll'], [Appointment, 'findOne'], [Appointment, 'create'],
    [PatientProfile, 'findOne'],
    [SlotHold, 'destroy'], [SlotHold, 'findOne'], [SlotHold, 'findAll'], [SlotHold, 'create'],
  ]
  const originals = methods.map(([model, method]) => [model, method, model[method]])
  const originalTransaction = sequelize.transaction
  let hold = null
  let appointment = null
  let slotBusy = false
  const date = dayjs().add(3, 'day').format('YYYY-MM-DD')
  const shift = { id: 77, workDate: date, startTime: '10:00:00', endTime: '10:30:00', slotMinutes: 30 }

  Doctor.findOne = async () => ({
    id: 42,
    consultationFee: 125000,
    user: { fullName: 'Database doctor' },
    specialty: { name: 'Database specialty' },
  })
  Doctor.findAll = async () => []
  WorkShift.findAll = async () => [shift]
  WorkShift.findOne = async () => shift
  Appointment.findAll = async () => []
  Appointment.findOne = async ({ where }) => appointment
    && appointment.patientId === where.patientId
    && (where.id === undefined || appointment.id === where.id)
    && (where.activeSlotKey === undefined || appointment.activeSlotKey === where.activeSlotKey)
    ? appointment
    : null
  Appointment.create = async (data) => {
    appointment = { ...data, id: 88, code: 'DLTEST001' }
    return appointment
  }
  PatientProfile.findOne = async () => ({ id: 11, fullName: 'Patient profile' })
  SlotHold.destroy = async ({ where }) => {
    if (hold && where.id === hold.id && where.patientId === hold.patientId) {
      hold = null
      return 1
    }
    return 0
  }
  SlotHold.findAll = async () => slotBusy ? [{ appointmentDate: date, startTime: '10:00:00' }] : []
  SlotHold.findOne = async ({ where }) => hold
    && hold.id === where.id
    && hold.patientId === where.patientId
    && hold.doctorId === where.doctorId
    && hold.appointmentDate === where.appointmentDate
    && hold.startTime === where.startTime
    && hold.expiresAt > new Date()
    ? hold
    : null
  SlotHold.create = async (data) => {
    if (slotBusy) {
      const error = new Error('Slot conflict')
      error.name = 'SequelizeUniqueConstraintError'
      throw error
    }
    hold = {
      ...data,
      id: 55,
      destroy: async () => { hold = null },
    }
    return hold
  }
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } })

  const invoke = async (body, conversationId) => {
    const result = { status: 200, body: null }
    const res = {
      status(code) { result.status = code; return this },
      json(payload) { result.body = payload; return this },
    }
    await chatWithAssistant({
      user: { id: 7 },
      body: { conversationId, ...body },
    }, res)
    return result
  }

  try {
    const booking = {
      doctorId: 42,
      profileId: 11,
      date,
      startTime: '10:00',
      reason: 'Follow-up consultation',
    }
    const held = await invoke({ ...booking, action: 'hold', message: 'Hold selected slot' }, 'stage3-hold-test')
    assert.equal(held.status, 201, JSON.stringify(held.body))
    assert.equal(held.body.holdId, 55)
    assert.equal(held.body.bookingSummary.profileName, 'Patient profile')

    const unconfirmed = await invoke({
      ...booking,
      holdId: 55,
      action: 'confirm_booking',
      confirmed: false,
      message: 'Do not confirm yet',
    }, 'stage3-hold-test')
    assert.equal(unconfirmed.status, 400)
    assert.equal(appointment, null)

    const confirmed = await invoke({
      ...booking,
      holdId: 55,
      action: 'confirm_booking',
      confirmed: true,
      message: 'Confirm booking',
    }, 'stage3-hold-test')
    assert.equal(confirmed.status, 201)
    assert.equal(confirmed.body.appointment.code, 'DLTEST001')
    assert.equal(hold, null)

    const repeated = await invoke({
      ...booking,
      holdId: 55,
      action: 'confirm_booking',
      confirmed: true,
      message: 'Confirm booking again',
    }, 'stage3-hold-test')
    assert.equal(repeated.body.idempotent, true)
    assert.equal(appointment.id, repeated.body.appointmentId)

    appointment = null
    hold = null
    const expiringBooking = { ...booking, date: dayjs().add(4, 'day').format('YYYY-MM-DD') }
    const expiringHold = await invoke({ ...expiringBooking, action: 'hold', message: 'Hold slot' }, 'stage3-expiry-test')
    assert.equal(expiringHold.status, 201)
    hold.expiresAt = new Date(Date.now() - 1000)
    const expired = await invoke({
      ...expiringBooking,
      holdId: expiringHold.body.holdId,
      action: 'confirm_booking',
      confirmed: true,
      message: 'Confirm booking',
    }, 'stage3-expiry-test')
    assert.equal(expired.status, 409)
    assert.equal(expired.body.slotExpiredOrUnavailable, true)

    hold = null
    slotBusy = true
    const busy = await invoke({ ...booking, action: 'hold', message: 'Hold slot' }, 'stage3-busy-test')
    assert.equal(busy.status, 409)
    assert.equal(busy.body.slotsExpiredOrUnavailable, true)

    slotBusy = false
    const declineConversation = 'stage6-decline-booking-test'
    const heldForDecline = await invoke({ ...booking, action: 'hold', message: 'Hold slot' }, declineConversation)
    assert.equal(heldForDecline.status, 201)
    const declinedBooking = await invoke({
      action: 'decline_booking',
      holdId: heldForDecline.body.holdId,
      message: 'Tôi từ chối đặt lịch',
    }, declineConversation)
    assert.equal(declinedBooking.status, 200)
    assert.equal(declinedBooking.body.holdReleased, true)
    assert.equal(hold, null)

    const declineActionConversation = 'stage6-decline-action-test'
    appointment = {
      id: 99,
      code: 'DLTEST002',
      patientId: 7,
      status: 'confirmed',
      appointmentDate: date,
      startTime: '10:00:00',
      endTime: '10:30:00',
      reason: 'Follow-up consultation',
      activeSlotKey: 'existing-slot',
    }
    const preparedCancel = await invoke({
      action: 'prepare_cancel',
      appointmentId: appointment.id,
      message: 'Prepare cancellation',
    }, declineActionConversation)
    assert.equal(preparedCancel.status, 200)
    const declinedAction = await invoke({
      action: 'decline_action',
      message: 'I decline the change',
    }, declineActionConversation)
    assert.equal(declinedAction.status, 200)
    const repeatedConfirmation = await invoke({
      action: 'confirm_cancel',
      appointmentId: appointment.id,
      confirmed: true,
      message: 'Confirm cancellation',
    }, declineActionConversation)
    assert.equal(repeatedConfirmation.status, 409)
    assert.equal(appointment.status, 'confirmed')
  } finally {
    for (const [model, method, original] of originals) model[method] = original
    sequelize.transaction = originalTransaction
  }
})
