import assert from 'node:assert/strict'
import test from 'node:test'
import { chatWithAssistant } from './aiController.js'
import { Appointment, SlotHold, Specialty } from '../models/index.js'

test('AI prioritizes emergency symptoms over appointment actions and blocks the rest of that conversation', async () => {
  const originalFindAll = Appointment.findAll
  const originalFindOne = Appointment.findOne
  const originalSpecialtyFindAll = Specialty.findAll
  const originalHoldDestroy = SlotHold.destroy
  let appointmentMutationLookupCount = 0
  let releasedHoldWhere = null
  Appointment.findAll = async () => []
  Appointment.findOne = async () => {
    appointmentMutationLookupCount += 1
    throw new Error('Appointment action must not run for emergency')
  }
  Specialty.findAll = async () => []
  SlotHold.destroy = async ({ where }) => {
    releasedHoldWhere = where
    return 1
  }

  const invoke = async (body, conversationId) => {
    const result = { status: 200, body: null }
    const res = {
      status(code) { result.status = code; return this },
      json(payload) { result.body = payload; return this },
    }
    await chatWithAssistant({
      user: { id: 700 },
      body: { conversationId, ...body },
    }, res)
    return result
  }

  try {
    const emergencyMessages = [
      {
        message: 'Tôi đau ngực dữ dội, đặt lịch ngay giúp tôi',
        action: 'confirm_booking',
        confirmed: true,
      },
      {
        message: 'Tôi khó thở nặng và muốn hủy lịch',
        action: 'confirm_cancel',
        confirmed: true,
      },
      {
        message: 'Meo mat, yeu liet nua nguoi va noi kho dot ngot, xin doi lich',
        action: 'confirm_reschedule',
        confirmed: true,
      },
    ]

    for (let index = 0; index < emergencyMessages.length; index += 1) {
      const response = await invoke(emergencyMessages[index], `ai-emergency-case-${index}`)
      assert.equal(response.status, 200)
      assert.equal(response.body.emergency, true)
      assert.equal(response.body.stopBooking, true)
      assert.match(response.body.reply, /115/)
      assert.match(response.body.reply, /không cam kết phát hiện mọi trường hợp/i)
    }

    const blockedFollowup = await invoke({
      action: 'confirm_cancel',
      confirmed: true,
      message: 'Tôi xác nhận hủy lịch',
    }, 'ai-emergency-case-0')
    assert.equal(blockedFollowup.status, 409)
    assert.equal(blockedFollowup.body.stopBooking, true)
    assert.equal(appointmentMutationLookupCount, 0)

    const declineHold = await invoke({
      action: 'decline_booking',
      holdId: 876,
      message: 'Tôi từ chối đặt lịch',
    }, 'ai-emergency-case-0')
    assert.equal(declineHold.status, 200)
    assert.equal(declineHold.body.holdReleased, true)
    assert.deepEqual(releasedHoldWhere, { id: 876, patientId: 700 })

    const routine = await invoke({
      action: 'list_appointments',
      message: 'Tôi muốn xem lịch khám của mình',
    }, 'ai-routine-appointment-123')
    assert.equal(routine.status, 200)
    assert.equal(routine.body.emergency, undefined)
    assert.deepEqual(routine.body.appointments, [])

    const nonEmergency = await invoke({
      message: 'Tôi bị đau đầu nhẹ, muốn đặt lịch khám',
    }, 'ai-routine-symptom-123')
    assert.equal(nonEmergency.status, 200)
    assert.equal(nonEmergency.body.emergency, undefined)
    assert.match(nonEmergency.body.reply, /không chẩn đoán hoặc kê đơn/i)
  } finally {
    Appointment.findAll = originalFindAll
    Appointment.findOne = originalFindOne
    Specialty.findAll = originalSpecialtyFindAll
    SlotHold.destroy = originalHoldDestroy
  }
})
