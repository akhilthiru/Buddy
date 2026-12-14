import crypto from 'node:crypto';
import { db, type DbMessage } from '../../database/in-memory-db.ts';
import { ContentFilter } from './content.filter.ts';
import { wsGateway } from './websocket.gateway.ts';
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
  MatchItem,
} from './messaging.types.ts';

export class MessagingService {
  private static assertBasicDetailsComplete(userId: string): void {
    const profile = db.userProfiles.get(userId);
    const missingFields = getMissingBasicFields(profile);
    if (missingFields.length > 0) {
      throw new RegistrationIncompleteError(
        `Complete your basic details to match and chat. Missing: ${missingFields.join(', ')}`,
        missingFields.map((name) => ({ name, reason: 'Required' }))
      );
    }
  }

  /**
   * Lists mutual matches for user (FR-20).
   */
  private static calculateAge(birthDate: Date): number {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }

  static listMatches(
    userId: string,
    opts?: { maxDistanceKm?: number | null }
  ): {
    matches: MatchItem[];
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

    const userMatches = db.matches.filter(
      (m) => m.status === 'ACTIVE' && (m.user1Id === userId || m.user2Id === userId)
    );

    const rawMatches = userMatches.map((m) => {
      const partnerId = m.user1Id === userId ? m.user2Id : m.user1Id;
      const partnerProfile = db.userProfiles.get(partnerId);
      const partnerLifestyle = db.lifestyleProfiles.get(partnerId);
      const rawPartnerRoom = db.roomListings.get(partnerId);
      const partnerRoom = rawPartnerRoom && isRoomLive(rawPartnerRoom) ? rawPartnerRoom : undefined;
      const conv = db.conversations.find((c) => c.matchId === m.id);
      const partnerLocation: ProfileLocationRecord | undefined = partnerProfile
        ? partnerProfile.location ||
          LocationService.normalizeProfileLocation(
            undefined,
            (partnerProfile as any).preferredLocations,
            partnerProfile.preferredSuburbs
          )
        : undefined;
      const publicLocation = LocationService.toPublicLocation(partnerLocation, partnerProfile?.preferredSuburbs);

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

      const age = partnerProfile?.birthDate ? this.calculateAge(partnerProfile.birthDate) : undefined;
      const primaryPhoto = partnerProfile?.photos?.[0]?.photoUrl;
      const avatarUrl = partnerProfile?.avatarUrl || primaryPhoto;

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

      const item: MatchItem = {
        id: m.id,
        matchedUserId: partnerId,
        matchedUserDisplayName: partnerProfile ? partnerProfile.displayName : 'Buddy User',
        matchedUserAvatarUrl: avatarUrl,
        compatibilityScore: m.compatibilityScore,
        matchedAt: m.matchedAt.toISOString(),
        conversationId: conv ? conv.id : '',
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
        preferredSuburbs: partnerProfile?.preferredSuburbs,
        minBudget: partnerProfile?.minBudget,
        maxBudget: partnerProfile?.maxBudget,
        interests: partnerProfile?.interests || [],
        lifestyle: lifestylePayload,
        topHighlights: highlights.slice(0, 3),
        photos: partnerProfile?.photos,
        hasRoom: Boolean(partnerRoom),
        roomListing: roomListingPayload,
        candidate: candidateObj,
      };

      return {
        item,
        location: partnerLocation,
        compatibilityScore: m.compatibilityScore,
        userId: partnerId,
      };
    });

    const { items: sorted, viewerHasLocation } = LocationService.sortAndFilterByDistance(
      viewerLocation,
      rawMatches,
      opts?.maxDistanceKm ?? null
    );

    const matches: MatchItem[] = sorted.map((entry) => {
      const m = entry.item;
      if (entry.distanceKm !== undefined) {
        m.distanceKm = entry.distanceKm;
        if (m.candidate) m.candidate.distanceKm = entry.distanceKm;
      }
      return m;
    });

    return {
      matches,
      totalCount: matches.length,
      viewerHasLocation,
      viewerNeedsLocationReselect: Boolean(viewerLocation?.needsReselect),
    };
  }

  /**
   * Unmatches a partner: deletes the match record, terminates the conversation
   * (removing it from both users' lists & disabling messaging), and notifies both users live.
   */
  static unmatch(userId: string, matchId: string): { matchId: string; conversationId?: string } {
    const matchIndex = db.matches.findIndex((m) => m.id === matchId);
    if (matchIndex === -1) {
      throw new NotFoundError('Match not found');
    }

    const match = db.matches[matchIndex];
    if (match.user1Id !== userId && match.user2Id !== userId) {
      throw new ForbiddenError('You are not a participant in this match');
    }

    const partnerId = match.user1Id === userId ? match.user2Id : match.user1Id;
    db.matches.splice(matchIndex, 1);

    const conv = db.conversations.find(
      (c) =>
        c.matchId === match.id ||
        ((c.user1Id === match.user1Id && c.user2Id === match.user2Id) ||
          (c.user1Id === match.user2Id && c.user2Id === match.user1Id))
    );
    if (conv) {
      conv.status = 'TERMINATED';
      conv.matchId = '';
      conv.updatedAt = new Date();
    }

    const payload = { matchId: match.id, conversationId: conv ? conv.id : '' };
    wsGateway.sendToUser(userId, 'MATCH_UNMATCHED', payload);
    wsGateway.sendToUser(partnerId, 'MATCH_UNMATCHED', payload);

    return { matchId: match.id, conversationId: conv?.id };
  }

  /**
   * Lists active conversations for the user with unread counters (FR-22, FR-24).
   */
  static listConversations(userId: string): ConversationItem[] {
    this.assertBasicDetailsComplete(userId);
    const userConvs = db.conversations
      .filter((c) => c.status !== 'TERMINATED' && (c.user1Id === userId || c.user2Id === userId))
      .sort((a, b) => b.lastMessageAt.getTime() - a.lastMessageAt.getTime());

    return userConvs.map((conv) => {
      const partnerId = conv.user1Id === userId ? conv.user2Id : conv.user1Id;
      const partnerProfile = db.userProfiles.get(partnerId);
      const primaryPhoto = partnerProfile?.photos?.[0]?.photoUrl;
      const avatarUrl = partnerProfile?.avatarUrl || primaryPhoto;

      // Last message
      const messages = db.messages
        .filter((m) => m.conversationId === conv.id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const lastMsg = messages[0];

      // Unread count (only incoming messages not yet READ)
      const unreadCount = db.messages.filter(
        (m) => m.conversationId === conv.id && m.senderUserId !== userId && m.status !== 'READ'
      ).length;

      return {
        id: conv.id,
        matchId: conv.matchId,
        participant: {
          id: partnerId,
          displayName: partnerProfile ? partnerProfile.displayName : 'Buddy User',
          avatarUrl,
          verificationBadge: partnerProfile ? partnerProfile.verificationBadge : 'UNVERIFIED',
          isOnline: wsGateway.isUserOnline(partnerId),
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
      };
    });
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

    if (conv.status !== 'ACTIVE') {
      throw new ForbiddenError(
        conv.status === 'TERMINATED'
          ? 'This conversation is no longer active due to an unmatch or block.'
          : 'This conversation has been archived.'
      );
    }

    const recipientUserId = conv.user1Id === senderUserId ? conv.user2Id : conv.user1Id;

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
}
