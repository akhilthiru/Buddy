import crypto from 'node:crypto';
import { db, type DbConversation, type DbMessage } from '../../database/in-memory-db.ts';
import { ContentFilter } from './content.filter.ts';
import { wsGateway } from './websocket.gateway.ts';
import { SafetyService } from '../safety/safety.service.ts';
import { isRoomLive, getMissingBasicFields } from '../../lib/profile-progress.ts';
import { LocationService, type ProfileLocationRecord } from '../locations/location.service.ts';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  RegistrationIncompleteError,
} from '../../common/errors/problem-details.ts';
import type {
  ChatMessageItem,
  ConversationItem,
} from './messaging.types.ts';

export class MessagingService {
  private static assertBasicDetailsComplete(userId: string): void {
    const profile = db.userProfiles.get(userId);
    const missingFields = getMissingBasicFields(profile);
    if (missingFields.length > 0) {
      throw new RegistrationIncompleteError(
        `Complete your basic details to connect and chat. Missing: ${missingFields.join(', ')}`,
        missingFields.map((name) => ({ name, reason: 'Required' }))
      );
    }
  }

  private static calculateAge(birthDate: Date): number {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }

  private static buildConversationItem(
    conv: DbConversation,
    userId: string,
    viewerLocation?: ProfileLocationRecord
  ): { item: ConversationItem; partnerLocation?: ProfileLocationRecord } {
    const partnerId = conv.user1Id === userId ? conv.user2Id : conv.user1Id;
    const partnerProfile = db.userProfiles.get(partnerId);
    const partnerLifestyle = db.lifestyleProfiles.get(partnerId);
    const rawPartnerRoom = db.roomListings.get(partnerId);
    const partnerRoom = rawPartnerRoom && isRoomLive(rawPartnerRoom) ? rawPartnerRoom : undefined;

    const partnerLocation: ProfileLocationRecord | undefined = partnerProfile
      ? partnerProfile.location ||
        LocationService.normalizeProfileLocation(
          undefined,
          (partnerProfile as any).preferredLocations,
          partnerProfile.preferredSuburbs
        )
      : undefined;
    const publicLocation = LocationService.toPublicLocation(
      partnerLocation,
      partnerProfile?.preferredSuburbs
    );

    const primaryPhoto = partnerProfile?.photos?.[0]?.photoUrl;
    const avatarUrl = partnerProfile?.avatarUrl || primaryPhoto;
    const age = partnerProfile?.birthDate ? this.calculateAge(partnerProfile.birthDate) : undefined;

    const highlights: string[] = [];
    if (partnerLifestyle) {
      if (partnerLifestyle.sleep.sleepPattern === 'EARLY_BIRD') highlights.push('Early Bird');
      else if (partnerLifestyle.sleep.sleepPattern === 'NIGHT_OWL') highlights.push('Night Owl');
      if (partnerLifestyle.cleanliness.cleanlinessLevel === 'METICULOUS') highlights.push('Clean & Organized');
      if (partnerLifestyle.dietary.dietType === 'STRICT_VEGETARIAN') highlights.push('Vegetarian');
      else if (partnerLifestyle.dietary.dietType === 'NON_VEGETARIAN') highlights.push('Non-Veg Friendly');
      if (partnerLifestyle.substances.smokingHabit === 'NON_SMOKER_STRICT') highlights.push('Non-Smoker');
      if ((partnerLifestyle as any).household?.householdVibe === 'QUIET_SANCTUARY') highlights.push('Quiet Sanctuary');
      else if ((partnerLifestyle as any).household?.householdVibe === 'SOCIALLY_ACTIVE') highlights.push('Socially Active');
    }

    const roomListingPayload = partnerRoom
      ? {
          id: partnerRoom.id,
          userId: partnerRoom.userId,
          roomAvailable: Boolean(partnerRoom.roomAvailable),
          propertyType: partnerRoom.propertyType,
          configuration: partnerRoom.configuration,
          locationLocality: partnerRoom.locationLocality,
          locationCity: partnerRoom.locationCity,
          sharingCount: partnerRoom.sharingCount,
          bathroomType: partnerRoom.bathroomType,
          monthlyRent: partnerRoom.monthlyRent,
          securityDeposit: partnerRoom.securityDeposit,
          maintenanceCharges: partnerRoom.maintenanceCharges,
          utilityBilling: partnerRoom.utilityBilling,
          availableFrom: partnerRoom.availableFrom,
          minimumStayMonths: partnerRoom.minimumStayMonths,
          locationSuburb: partnerRoom.locationSuburb,
          amenities: partnerRoom.amenities || [],
          furnishings: partnerRoom.furnishings || [],
          parking: partnerRoom.parking,
          maxOccupants: partnerRoom.maxOccupants,
          bedsAvailable: partnerRoom.bedsAvailable,
          petsAllowed: partnerRoom.petsAllowed,
          entryTimeType: partnerRoom.entryTimeType,
          entryCurfewTime: partnerRoom.entryCurfewTime,
          visitorsPolicy: partnerRoom.visitorsPolicy,
          substancePolicy: partnerRoom.substancePolicy,
          cookingAllowed: partnerRoom.cookingAllowed,
          noticePeriodValue: partnerRoom.noticePeriodValue,
          noticePeriodUnit: partnerRoom.noticePeriodUnit,
          photos: [...(partnerRoom.photos || [])].sort((a, b) => a.orderIndex - b.orderIndex),
        }
      : undefined;

    const lifestylePayload = partnerLifestyle
      ? {
          sleepPattern: partnerLifestyle.sleep?.sleepPattern,
          cleanlinessLevel: partnerLifestyle.cleanliness?.cleanlinessLevel,
          dietType: partnerLifestyle.dietary?.dietType,
          smokingHabit: partnerLifestyle.substances?.smokingHabit,
          alcoholHabit: partnerLifestyle.substances?.alcoholHabit,
          householdVibe: (partnerLifestyle as any).household?.householdVibe,
          guestFrequency: partnerLifestyle.social?.guestFrequency,
          billsHabit: (partnerLifestyle as any).household?.billsHabit,
          sharingHabit: (partnerLifestyle as any).household?.sharingHabit,
          workMode: partnerLifestyle.work?.workMode,
        }
      : undefined;

    let distanceKm: number | undefined;
    if (
      viewerLocation &&
      typeof viewerLocation.latitude === 'number' &&
      typeof viewerLocation.longitude === 'number' &&
      partnerLocation &&
      typeof partnerLocation.latitude === 'number' &&
      typeof partnerLocation.longitude === 'number'
    ) {
      distanceKm = Math.round(
        LocationService.calculateHaversineKm(
          viewerLocation.latitude,
          viewerLocation.longitude,
          partnerLocation.latitude,
          partnerLocation.longitude
        ) * 10
      ) / 10;
    }

    const candidateObj = {
      userId: partnerId,
      displayName: partnerProfile ? partnerProfile.displayName : 'Buddy User',
      age,
      gender: partnerProfile?.gender,
      occupation: partnerProfile?.occupation,
      collegeOrCompany: partnerProfile?.collegeOrCompany,
      bio: partnerProfile?.bio,
      modality: partnerProfile?.modality,
      preferredGender: partnerProfile?.preferredGender,
      moveInFlexibility: partnerProfile?.moveInFlexibility,
      verificationBadge: partnerProfile?.verificationBadge,
      location: publicLocation,
      ...(distanceKm !== undefined ? { distanceKm } : {}),
      preferredSuburbs: partnerProfile?.preferredSuburbs || [],
      minBudget: partnerProfile?.minBudget,
      maxBudget: partnerProfile?.maxBudget,
      interests: partnerProfile?.interests || [],
      lifestyle: lifestylePayload,
      photos: partnerProfile?.photos || [],
      topHighlights: highlights.slice(0, 3),
      avatarUrl,
      hasRoom: Boolean(partnerRoom),
      roomListing: roomListingPayload,
    };

    const messages = db.messages
      .filter((m) => m.conversationId === conv.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const lastMsg = messages[0];

    const unreadCount = db.messages.filter(
      (m) => m.conversationId === conv.id && m.senderUserId !== userId && m.status !== 'READ'
    ).length;

    const partnerUser = db.users.get(partnerId);
    const isPartnerOnline = wsGateway.isUserOnline(partnerId);
    const partnerLastSeenAt = isPartnerOnline
      ? new Date().toISOString()
      : (partnerUser?.lastSeenAt || partnerProfile?.updatedAt || partnerUser?.updatedAt)?.toISOString();

    const item: ConversationItem = {
      id: conv.id,
      participant: {
        id: partnerId,
        displayName: partnerProfile ? partnerProfile.displayName : 'Buddy User',
        avatarUrl,
        verificationBadge: partnerProfile ? partnerProfile.verificationBadge : 'UNVERIFIED',
        isOnline: isPartnerOnline,
        ...(partnerLastSeenAt ? { lastSeenAt: partnerLastSeenAt } : {}),
      },
      lastMessage: lastMsg
        ? {
            id: lastMsg.id,
            conversationId: lastMsg.conversationId,
            senderUserId: lastMsg.senderUserId,
            content: lastMsg.content,
            status: lastMsg.status,
            createdAt: lastMsg.createdAt.toISOString(),
            readAt: lastMsg.readAt?.toISOString(),
            warningNotice: lastMsg.warningNotice,
          }
        : undefined,
      status: conv.status,
      lastMessageAt: conv.lastMessageAt.toISOString(),
      unreadCount,
      location: publicLocation,
      ...(distanceKm !== undefined ? { distanceKm } : {}),
      hasRoom: Boolean(partnerRoom),
      roomListing: roomListingPayload,
      candidate: candidateObj,
    };

    return { item, partnerLocation };
  }

  /**
   * Creates or returns a direct 1-on-1 conversation without requiring a mutual match.
   */
  static createOrGetConversation(userId: string, targetUserId: string): ConversationItem {
    if (!targetUserId) {
      throw new BadRequestError('targetUserId is required');
    }
    if (userId === targetUserId) {
      throw new BadRequestError('Cannot start a conversation with yourself');
    }

    this.assertBasicDetailsComplete(userId);

    const targetUser = db.users.get(targetUserId);
    if (!targetUser || targetUser.status !== 'ACTIVE') {
      throw new NotFoundError('Target user is not active on Buddy');
    }

    if (SafetyService.isBlockedBetween(userId, targetUserId)) {
      throw new ForbiddenError('Messaging is disabled because one of the users has blocked the other.');
    }

    const [user1Id, user2Id] =
      userId < targetUserId ? [userId, targetUserId] : [targetUserId, userId];

    let conv = db.conversations.find(
      (c) =>
        (c.user1Id === user1Id && c.user2Id === user2Id) ||
        (c.user1Id === user2Id && c.user2Id === user1Id)
    );

    const now = new Date();
    if (!conv) {
      conv = {
        id: crypto.randomUUID(),
        user1Id,
        user2Id,
        status: 'ACTIVE',
        hiddenForUserIds: [],
        lastMessageAt: now,
        createdAt: now,
        updatedAt: now,
      };
      db.conversations.push(conv);
    } else {
      if (conv.status !== 'ACTIVE') {
        conv.status = 'ACTIVE';
        conv.updatedAt = now;
      }
      if (Array.isArray(conv.hiddenForUserIds) && conv.hiddenForUserIds.includes(userId)) {
        conv.hiddenForUserIds = conv.hiddenForUserIds.filter((id) => id !== userId);
        conv.updatedAt = now;
      }
    }

    const viewerProfile = db.userProfiles.get(userId);
    const viewerLocation = viewerProfile
      ? viewerProfile.location ||
        LocationService.normalizeProfileLocation(
          undefined,
          (viewerProfile as any).preferredLocations,
          viewerProfile.preferredSuburbs
        )
      : undefined;

    return this.buildConversationItem(conv, userId, viewerLocation).item;
  }

  /**
   * Lists active conversations for the user, excluding blocked pairs (FR-22, FR-24).
   */
  static listConversations(
    userId: string,
    opts?: { maxDistanceKm?: number | null }
  ): {
    conversations: ConversationItem[];
    totalCount: number;
    viewerHasLocation: boolean;
    viewerNeedsLocationReselect: boolean;
  } {
    this.assertBasicDetailsComplete(userId);

    const viewerProfile = db.userProfiles.get(userId);
    const viewerLocation: ProfileLocationRecord | undefined = viewerProfile
      ? viewerProfile.location ||
        LocationService.normalizeProfileLocation(
          undefined,
          (viewerProfile as any).preferredLocations,
          viewerProfile.preferredSuburbs
        )
      : undefined;

    const userConvs = db.conversations
      .filter((c) => {
        if (c.status === 'TERMINATED') return false;
        if (c.user1Id !== userId && c.user2Id !== userId) return false;
        if (Array.isArray(c.hiddenForUserIds) && c.hiddenForUserIds.includes(userId)) return false;
        const partnerId = c.user1Id === userId ? c.user2Id : c.user1Id;
        if (SafetyService.isBlockedBetween(userId, partnerId)) return false;
        return true;
      })
      .sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime());

    const built = userConvs.map((conv) => this.buildConversationItem(conv, userId, viewerLocation));

    let conversations: ConversationItem[];
    let viewerHasLocation = Boolean(
      viewerLocation &&
        typeof viewerLocation.latitude === 'number' &&
        typeof viewerLocation.longitude === 'number'
    );

    if (opts && opts.maxDistanceKm !== undefined) {
      const sorted = LocationService.sortAndFilterByDistance(
        viewerLocation,
        built.map((b) => ({
          item: b.item,
          location: b.partnerLocation,
          compatibilityScore: 100,
          userId: b.item.participant.id,
        })),
        opts.maxDistanceKm
      );
      viewerHasLocation = sorted.viewerHasLocation;
      conversations = sorted.items.map((entry) => entry.item);
    } else {
      conversations = built.map((b) => b.item);
    }

    return {
      conversations,
      totalCount: conversations.length,
      viewerHasLocation,
      viewerNeedsLocationReselect: Boolean(viewerLocation?.needsReselect),
    };
  }

  /**
   * Upgrades pending SENT messages addressed to `userId` to DELIVERED on socket connect.
   */
  static markDeliveredForUser(userId: string): boolean {
    let changed = false;
    const activeConvs = db.conversations.filter(
      (c) => c.status === 'ACTIVE' && (c.user1Id === userId || c.user2Id === userId)
    );
    for (const conv of activeConvs) {
      const partnerId = conv.user1Id === userId ? conv.user2Id : conv.user1Id;
      if (SafetyService.isBlockedBetween(userId, partnerId)) continue;
      const deliveredIds: string[] = [];
      for (const m of db.messages) {
        if (m.conversationId === conv.id && m.senderUserId === partnerId && m.status === 'SENT') {
          m.status = 'DELIVERED';
          deliveredIds.push(m.id);
          changed = true;
        }
      }
      if (deliveredIds.length > 0) {
        wsGateway.sendToUser(partnerId, 'MESSAGE_DELIVERED', {
          conversationId: conv.id,
          messageIds: deliveredIds,
        });
      }
    }
    return changed;
  }

  /**
   * Marks incoming messages in a conversation as READ and notifies the sender live.
   */
  static markConversationRead(
    conversationId: string,
    userId: string
  ): { updatedCount: number; messageIds: string[]; readAt: string } {
    const conv = db.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      throw new NotFoundError('Conversation not found');
    }
    if (conv.user1Id !== userId && conv.user2Id !== userId) {
      throw new ForbiddenError('You are not a participant in this conversation');
    }
    this.assertBasicDetailsComplete(userId);

    const partnerId = conv.user1Id === userId ? conv.user2Id : conv.user1Id;
    if (conv.status === 'TERMINATED' || SafetyService.isBlockedBetween(userId, partnerId)) {
      throw new ForbiddenError('This conversation is no longer active because a user was blocked.');
    }

    const now = new Date();
    const messageIds: string[] = [];

    for (const m of db.messages) {
      if (m.conversationId === conversationId && m.senderUserId !== userId && m.status !== 'READ') {
        m.status = 'READ';
        m.readAt = now;
        messageIds.push(m.id);
      }
    }

    const readAtIso = now.toISOString();
    if (messageIds.length > 0) {
      wsGateway.sendToUser(partnerId, 'MESSAGE_READ', {
        conversationId,
        messageIds,
        readAt: readAtIso,
        readerUserId: userId,
      });
    }

    return { updatedCount: messageIds.length, messageIds, readAt: readAtIso };
  }

  /**
   * Sends 1-on-1 text message with contact harvesting scanner and real-time delivery (FR-22, FR-23).
   */
  static sendMessage(
    conversationId: string,
    senderUserId: string,
    content: string
  ): ChatMessageItem {
    if (!content || content.trim().length === 0) {
      throw new BadRequestError('Message content cannot be empty');
    }
    if (content.length > 2000) {
      throw new BadRequestError('Message exceeds maximum limit of 2,000 characters');
    }

    const conv = db.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      throw new NotFoundError('Conversation not found');
    }

    if (conv.user1Id !== senderUserId && conv.user2Id !== senderUserId) {
      throw new ForbiddenError('You are not a participant in this conversation');
    }

    this.assertBasicDetailsComplete(senderUserId);

    const recipientUserId = conv.user1Id === senderUserId ? conv.user2Id : conv.user1Id;
    if (SafetyService.isBlockedBetween(senderUserId, recipientUserId)) {
      throw new ForbiddenError('Messaging is disabled because one of the users has blocked the other.');
    }

    if (conv.status !== 'ACTIVE') {
      throw new ForbiddenError(
        conv.status === 'TERMINATED'
          ? 'This conversation is no longer active because a user was blocked.'
          : 'This conversation has been archived.'
      );
    }

    // DPDP contact harvesting filter
    const warningNotice = ContentFilter.scanForContactDetails(content);

    const now = new Date();
    const isRecipientOnline = wsGateway.isUserOnline(recipientUserId);

    const message: DbMessage = {
      id: crypto.randomUUID(),
      conversationId,
      senderUserId,
      content: content.trim(),
      status: isRecipientOnline ? 'DELIVERED' : 'SENT',
      createdAt: now,
      warningNotice,
    };

    db.messages.push(message);
    conv.lastMessageAt = now;
    conv.hiddenForUserIds = [];

    const chatItem: ChatMessageItem = {
      id: message.id,
      conversationId: message.conversationId,
      senderUserId: message.senderUserId,
      content: message.content,
      status: message.status,
      createdAt: message.createdAt.toISOString(),
      warningNotice: message.warningNotice,
    };

    // Real-time dispatch via WebSocket to recipient and other open tabs of sender
    if (isRecipientOnline) {
      wsGateway.sendToUser(recipientUserId, 'NEW_MESSAGE', chatItem);
    }
    wsGateway.sendToUser(senderUserId, 'NEW_MESSAGE', chatItem);

    return chatItem;
  }

  /**
   * Fetches conversation message history and marks incoming messages as READ (FR-22).
   */
  static getMessages(
    conversationId: string,
    userId: string,
    limit = 50
  ): { messages: ChatMessageItem[]; hasMore: boolean; markedReadCount?: number } {
    const readRes = this.markConversationRead(conversationId, userId);

    const convMessages = db.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    const paginated = convMessages.slice(-limit);

    return {
      messages: paginated.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        senderUserId: m.senderUserId,
        content: m.content,
        status: m.status,
        createdAt: m.createdAt.toISOString(),
        readAt: m.readAt?.toISOString(),
        warningNotice: m.warningNotice,
      })),
      hasMore: convMessages.length > limit,
      markedReadCount: readRes.updatedCount,
    };
  }

  /**
   * Archives conversation.
   */
  static archiveConversation(conversationId: string, userId: string): void {
    const conv = db.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      throw new NotFoundError('Conversation not found');
    }

    if (conv.user1Id !== userId && conv.user2Id !== userId) {
      throw new ForbiddenError('You are not a participant in this conversation');
    }

    this.assertBasicDetailsComplete(userId);

    conv.status = 'ARCHIVED';
  }

  /**
   * Removes a user from the caller's chat list without deleting message history,
   * and clears prior discovery swipe records so the user appears in Discover again.
   */
  static removeConversationFromList(
    conversationId: string,
    userId: string
  ): { success: boolean; conversationId: string; removedPartnerId: string } {
    const conv = db.conversations.find((c) => c.id === conversationId);
    if (!conv) {
      throw new NotFoundError('Conversation not found');
    }

    if (conv.user1Id !== userId && conv.user2Id !== userId) {
      throw new ForbiddenError('You are not a participant in this conversation');
    }

    this.assertBasicDetailsComplete(userId);

    const partnerId = conv.user1Id === userId ? conv.user2Id : conv.user1Id;
    if (!Array.isArray(conv.hiddenForUserIds)) {
      conv.hiddenForUserIds = [];
    }
    if (!conv.hiddenForUserIds.includes(userId)) {
      conv.hiddenForUserIds.push(userId);
    }
    conv.updatedAt = new Date();

    // Remove the caller's swipe record for this partner so they reappear in Discover/Match
    db.discoverySwipes = db.discoverySwipes.filter(
      (s) => !(s.actorUserId === userId && s.targetUserId === partnerId)
    );

    return {
      success: true,
      conversationId: conv.id,
      removedPartnerId: partnerId,
    };
  }
}
