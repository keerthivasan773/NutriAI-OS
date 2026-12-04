import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationChannel, SleepAlarmTone } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertPublicPushHostDns,
  buildSafeNotificationPayload,
  evaluateQuietHours,
  hashEndpoint,
  isValidIanaTimezone,
  maskEndpointPreview,
  NotificationPresetType,
  validatePushEndpointUrl,
} from './domain/push-security';
import {
  RegisterPushSubscriptionDto,
  TestDispatchDto,
  UpdateNotificationPreferenceDto,
} from './dto/notifications.dto';
import { PushTransport } from './push-transport';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject('PUSH_TRANSPORT') private readonly pushTransport: PushTransport,
  ) {}

  getVapidConfig() {
    const publicKey = this.pushTransport.getPublicKey();
    const configured = this.pushTransport.isConfigured();
    return {
      configured,
      isPushConfigured: configured,
      publicKey,
    };
  }

  async getPreferences(userId: string) {
    let pref = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });

    if (!pref) {
      pref = await this.prisma.notificationPreference.create({
        data: { userId },
      });
    }

    const vapid = this.getVapidConfig();
    return {
      id: pref.id,
      channel: pref.channel,
      mealReminders: pref.mealReminders,
      breakfastTime: pref.breakfastTime,
      lunchTime: pref.lunchTime,
      dinnerTime: pref.dinnerTime,
      hydrationReminders: pref.hydrationReminders,
      workoutReminders: pref.workoutReminders,
      workoutReminderTime: pref.workoutReminderTime,
      weeklyReportAlert: pref.weeklyReportAlert,
      quietHoursEnabled: pref.quietHoursEnabled,
      quietHoursStart: pref.quietHoursStart,
      quietHoursEnd: pref.quietHoursEnd,
      timezone: pref.timezone,
      sleepReminderEnabled: pref.sleepReminderEnabled,
      sleepBedtime: pref.sleepBedtime,
      wakeAlarmEnabled: pref.wakeAlarmEnabled,
      wakeAlarmTime: pref.wakeAlarmTime,
      sleepAlarmTone: pref.sleepAlarmTone,
      snoozeMinutes: pref.snoozeMinutes,
      vapidConfigured: vapid.configured,
      isPushConfigured: vapid.isPushConfigured,
      updatedAt: pref.updatedAt.toISOString(),
    };
  }

  async updatePreferences(
    userId: string,
    dto: UpdateNotificationPreferenceDto,
  ) {
    if (dto.timezone && !isValidIanaTimezone(dto.timezone)) {
      throw new BadRequestException({
        code: 'INVALID_TIMEZONE',
        message: 'timezone must be a valid IANA timezone identifier (e.g. Asia/Kolkata, UTC)',
      });
    }

    const updated = await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        channel: dto.channel ?? NotificationChannel.WEB_PUSH,
        mealReminders: dto.mealReminders ?? true,
        breakfastTime: dto.breakfastTime ?? '08:30',
        lunchTime: dto.lunchTime ?? '13:00',
        dinnerTime: dto.dinnerTime ?? '20:00',
        hydrationReminders: dto.hydrationReminders ?? true,
        workoutReminders: dto.workoutReminders ?? true,
        workoutReminderTime: dto.workoutReminderTime ?? '18:00',
        weeklyReportAlert: dto.weeklyReportAlert ?? true,
        quietHoursEnabled: dto.quietHoursEnabled ?? false,
        quietHoursStart: dto.quietHoursStart ?? '22:30',
        quietHoursEnd: dto.quietHoursEnd ?? '07:00',
        timezone: dto.timezone ?? 'UTC',
        sleepReminderEnabled: dto.sleepReminderEnabled ?? false,
        sleepBedtime: dto.sleepBedtime ?? '22:30',
        wakeAlarmEnabled: dto.wakeAlarmEnabled ?? false,
        wakeAlarmTime: dto.wakeAlarmTime ?? '06:30',
        sleepAlarmTone: dto.sleepAlarmTone ?? SleepAlarmTone.GENTLE_CHIME,
        snoozeMinutes: dto.snoozeMinutes ?? 10,
      },
      update: {
        ...(dto.channel !== undefined ? { channel: dto.channel } : {}),
        ...(dto.mealReminders !== undefined
          ? { mealReminders: dto.mealReminders }
          : {}),
        ...(dto.breakfastTime !== undefined
          ? { breakfastTime: dto.breakfastTime }
          : {}),
        ...(dto.lunchTime !== undefined ? { lunchTime: dto.lunchTime } : {}),
        ...(dto.dinnerTime !== undefined ? { dinnerTime: dto.dinnerTime } : {}),
        ...(dto.hydrationReminders !== undefined
          ? { hydrationReminders: dto.hydrationReminders }
          : {}),
        ...(dto.workoutReminders !== undefined
          ? { workoutReminders: dto.workoutReminders }
          : {}),
        ...(dto.workoutReminderTime !== undefined
          ? { workoutReminderTime: dto.workoutReminderTime }
          : {}),
        ...(dto.weeklyReportAlert !== undefined
          ? { weeklyReportAlert: dto.weeklyReportAlert }
          : {}),
        ...(dto.quietHoursEnabled !== undefined
          ? { quietHoursEnabled: dto.quietHoursEnabled }
          : {}),
        ...(dto.quietHoursStart !== undefined
          ? { quietHoursStart: dto.quietHoursStart }
          : {}),
        ...(dto.quietHoursEnd !== undefined
          ? { quietHoursEnd: dto.quietHoursEnd }
          : {}),
        ...(dto.timezone !== undefined ? { timezone: dto.timezone } : {}),
        ...(dto.sleepReminderEnabled !== undefined
          ? { sleepReminderEnabled: dto.sleepReminderEnabled }
          : {}),
        ...(dto.sleepBedtime !== undefined
          ? { sleepBedtime: dto.sleepBedtime }
          : {}),
        ...(dto.wakeAlarmEnabled !== undefined
          ? { wakeAlarmEnabled: dto.wakeAlarmEnabled }
          : {}),
        ...(dto.wakeAlarmTime !== undefined
          ? { wakeAlarmTime: dto.wakeAlarmTime }
          : {}),
        ...(dto.sleepAlarmTone !== undefined
          ? { sleepAlarmTone: dto.sleepAlarmTone }
          : {}),
        ...(dto.snoozeMinutes !== undefined
          ? { snoozeMinutes: dto.snoozeMinutes }
          : {}),
      },
    });

    const vapid = this.getVapidConfig();
    return {
      id: updated.id,
      channel: updated.channel,
      mealReminders: updated.mealReminders,
      breakfastTime: updated.breakfastTime,
      lunchTime: updated.lunchTime,
      dinnerTime: updated.dinnerTime,
      hydrationReminders: updated.hydrationReminders,
      workoutReminders: updated.workoutReminders,
      workoutReminderTime: updated.workoutReminderTime,
      weeklyReportAlert: updated.weeklyReportAlert,
      quietHoursEnabled: updated.quietHoursEnabled,
      quietHoursStart: updated.quietHoursStart,
      quietHoursEnd: updated.quietHoursEnd,
      timezone: updated.timezone,
      sleepReminderEnabled: updated.sleepReminderEnabled,
      sleepBedtime: updated.sleepBedtime,
      wakeAlarmEnabled: updated.wakeAlarmEnabled,
      wakeAlarmTime: updated.wakeAlarmTime,
      sleepAlarmTone: updated.sleepAlarmTone,
      snoozeMinutes: updated.snoozeMinutes,
      vapidConfigured: vapid.configured,
      isPushConfigured: vapid.isPushConfigured,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async listSubscriptions(userId: string) {
    const subs = await this.prisma.pushSubscription.findMany({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        endpoint: true,
        endpointHash: true,
        deviceLabel: true,
        isActive: true,
        lastSentAt: true,
        createdAt: true,
      },
    });

    return {
      subscriptions: subs.map((s) => ({
        id: s.id,
        endpointPreview: maskEndpointPreview(s.endpoint),
        endpointHash: s.endpointHash,
        deviceLabel: s.deviceLabel,
        isActive: s.isActive,
        lastSentAt: s.lastSentAt ? s.lastSentAt.toISOString() : null,
        createdAt: s.createdAt.toISOString(),
      })),
    };
  }

  async registerSubscription(userId: string, dto: RegisterPushSubscriptionDto) {
    const endpointCheck = validatePushEndpointUrl(dto.endpoint);
    if (!endpointCheck.valid || !endpointCheck.url) {
      throw new BadRequestException({
        code: 'INVALID_PUSH_ENDPOINT',
        message: endpointCheck.reason || 'Invalid push subscription endpoint URL',
      });
    }

    try {
      await assertPublicPushHostDns(endpointCheck.url);
    } catch (dnsErr) {
      const msg = dnsErr instanceof Error ? dnsErr.message : '';
      if (msg.includes('private or loopback')) {
        throw new BadRequestException({
          code: 'INVALID_PUSH_ENDPOINT',
          message: msg,
        });
      }
    }

    const endpoint = dto.endpoint.trim();
    const endpointHash = hashEndpoint(endpoint);

    const saved = await this.prisma.pushSubscription.upsert({
      where: { userId_endpointHash: { userId, endpointHash } },
      create: {
        userId,
        endpoint,
        endpointHash,
        p256dh: dto.keys.p256dh.trim(),
        auth: dto.keys.auth.trim(),
        userAgent: dto.userAgent?.trim().slice(0, 255) || null,
        deviceLabel: dto.deviceLabel?.trim().slice(0, 80) || null,
        isActive: true,
        revokedAt: null,
      },
      update: {
        endpoint,
        p256dh: dto.keys.p256dh.trim(),
        auth: dto.keys.auth.trim(),
        userAgent: dto.userAgent?.trim().slice(0, 255) || null,
        deviceLabel: dto.deviceLabel?.trim().slice(0, 80) || null,
        isActive: true,
        revokedAt: null,
      },
      select: {
        id: true,
        endpoint: true,
        endpointHash: true,
        deviceLabel: true,
        isActive: true,
        createdAt: true,
      },
    });

    return {
      id: saved.id,
      endpointPreview: maskEndpointPreview(saved.endpoint),
      endpointHash: saved.endpointHash,
      deviceLabel: saved.deviceLabel,
      isActive: saved.isActive,
      createdAt: saved.createdAt.toISOString(),
    };
  }

  async removeSubscription(userId: string, subscriptionId: string) {
    const existing = await this.prisma.pushSubscription.findFirst({
      where: { id: subscriptionId, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Push subscription not found');
    }

    await this.prisma.pushSubscription.deleteMany({
      where: { id: subscriptionId, userId },
    });

    return { deleted: true, id: subscriptionId };
  }

  async sendTestDispatch(userId: string, dto: TestDispatchDto) {
    const pref = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });

    const quietCheck = evaluateQuietHours({
      enabled: pref?.quietHoursEnabled ?? false,
      startHHmm: pref?.quietHoursStart ?? '22:30',
      endHHmm: pref?.quietHoursEnd ?? '07:00',
      timezone: pref?.timezone ?? 'UTC',
    });

    const presetType: NotificationPresetType = dto?.type ?? 'TEST';
    const payload = buildSafeNotificationPayload(presetType);
    const isWakeAlarm = presetType === 'WAKE_UP_ALARM';

    if (!isWakeAlarm && quietCheck.suppressed) {
      return {
        sent: false,
        suppressedByQuietHours: true,
        isPushConfigured: this.pushTransport.isConfigured(),
        dispatchedCount: 0,
        deactivatedCount: 0,
        fallbackUsed: true,
        mode: 'IN_APP_FALLBACK',
        localTime: quietCheck.localTime,
        quietHoursWindow: quietCheck.windowLabel,
        message: `Notification suppressed during configured quiet hours (${quietCheck.windowLabel}).`,
      };
    }

    if (!this.pushTransport.isConfigured()) {
      return {
        sent: false,
        suppressedByQuietHours: false,
        isPushConfigured: false,
        dispatchedCount: 0,
        deactivatedCount: 0,
        fallbackUsed: true,
        mode: 'IN_APP_FALLBACK',
        preview: payload,
        message:
          'Web Push VAPID keys are not configured on this server; returning safe in-app preview.',
      };
    }

    const activeSubs = await this.prisma.pushSubscription.findMany({
      where: { userId, isActive: true },
    });

    if (activeSubs.length === 0) {
      return {
        sent: false,
        suppressedByQuietHours: false,
        isPushConfigured: true,
        dispatchedCount: 0,
        deactivatedCount: 0,
        fallbackUsed: true,
        mode: 'IN_APP_FALLBACK',
        preview: payload,
        message: 'No active Web Push device subscriptions registered for this account.',
      };
    }

    let dispatchedCount = 0;
    let deactivatedCount = 0;
    const now = new Date();

    for (const sub of activeSubs) {
      const result = await this.pushTransport.send({
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
        payload,
      });

      if (result.delivered) {
        dispatchedCount += 1;
        await this.prisma.pushSubscription.update({
          where: { id: sub.id },
          data: { lastSentAt: now },
        });
      } else if (result.expired) {
        deactivatedCount += 1;
        await this.prisma.pushSubscription.update({
          where: { id: sub.id },
          data: { isActive: false, revokedAt: now },
        });
      }
    }

    return {
      sent: dispatchedCount > 0,
      suppressedByQuietHours: false,
      isPushConfigured: true,
      dispatchedCount,
      deactivatedCount,
      fallbackUsed: dispatchedCount === 0,
      mode: dispatchedCount > 0 ? 'WEB_PUSH' : 'IN_APP_FALLBACK',
      message:
        dispatchedCount > 0
          ? `Dispatched push notification to ${dispatchedCount} device(s).`
          : 'Push delivery did not reach any registered endpoint.',
    };
  }
}
