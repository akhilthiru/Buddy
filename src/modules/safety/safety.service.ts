import crypto from 'node:crypto';
import { db } from '../../database/in-memory-db.ts';
import { wsGateway } from '../messaging/websocket.gateway.ts';
import { BadRequestError, NotFoundError } from '../../common/errors/problem-details.ts';
import type {
  BlockUserRequest,
  BlockedUserItem,
  ReportUserRequest,
  ReportUserResponse,
} from './safety.types.ts';

export class SafetyService {
  /**
   * Checks whether either user has blocked the other.
   */
  static isBlockedBetween(userAId: string, userBId: string): boolean {
    if (!userAId || !userBId) return false;
    return db.userBlocks.some(
      (b) =>
        (b.blockerUserId === userAId && b.blockedUserId === userBId) ||
        (b.blockerUserId === userBId && b.blockedUserId === userAId)
    );
  }

  /**
   * Lists users blocked by `blockerUserId`.
   */
  static listBlockedUsers(blockerUserId: string): BlockedUserItem[] {
    return db.userBlocks
      .filter((b) => b.blockerUserId === blockerUserId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((b) => {
        const profile = db.userProfiles.get(b.blockedUserId);
        const primaryPhoto = profile?.photos?.[0]?.photoUrl;
        return {
          userId: b.blockedUserId,
          displayName: profile?.displayName || 'Buddy User',
          avatarUrl: profile?.avatarUrl || primaryPhoto,
          blockedAt: b.createdAt.toISOString(),
          reason: b.reason,
        };
      });
  }

  /**
   * Instantly blocks a user, terminates any active conversation, and notifies connected clients (FR-27).
   */
  static blockUser(
    blockerUserId: string,
    req: BlockUserRequest
  ): { success: boolean; conversationId?: string } {
    if (blockerUserId === req.targetUserId) {
      throw new BadRequestError('Cannot block yourself');
    }

    const targetUser = db.users.get(req.targetUserId);
    if (!targetUser) {
      throw new NotFoundError('Target user not found');
    }

    const alreadyBlocked = db.userBlocks.some(
      (b) => b.blockerUserId === blockerUserId && b.blockedUserId === req.targetUserId
    );

    if (!alreadyBlocked) {
      db.userBlocks.push({
        id: crypto.randomUUID(),
        blockerUserId,
        blockedUserId: req.targetUserId,
        reason: req.reason,
        createdAt: new Date(),
      });
    }

    // Terminate any active conversation between the two users
    const conv = db.conversations.find(
      (c) =>
        (c.user1Id === blockerUserId && c.user2Id === req.targetUserId) ||
        (c.user2Id === blockerUserId && c.user1Id === req.targetUserId)
    );
    if (conv) {
      conv.status = 'TERMINATED';
      conv.updatedAt = new Date();
    }

    const payload = {
      conversationId: conv ? conv.id : '',
      blockerUserId,
      blockedUserId: req.targetUserId,
    };
    wsGateway.sendToUser(blockerUserId, 'USER_BLOCKED', payload);
    wsGateway.sendToUser(req.targetUserId, 'USER_BLOCKED', payload);

    return { success: true, conversationId: conv?.id };
  }

  /**
   * Unblocks a user and restores a terminated conversation if no reverse block remains.
   */
  static unblockUser(blockerUserId: string, targetUserId: string): { success: boolean } {
    const index = db.userBlocks.findIndex(
      (b) => b.blockerUserId === blockerUserId && b.blockedUserId === targetUserId
    );
    if (index === -1) {
      throw new NotFoundError('Block record not found');
    }

    db.userBlocks.splice(index, 1);

    const conv = db.conversations.find(
      (c) =>
        (c.user1Id === blockerUserId && c.user2Id === targetUserId) ||
        (c.user2Id === blockerUserId && c.user1Id === targetUserId)
    );
    if (conv && conv.status === 'TERMINATED' && !this.isBlockedBetween(blockerUserId, targetUserId)) {
      conv.status = 'ACTIVE';
      conv.updatedAt = new Date();
    }

    const payload = {
      conversationId: conv ? conv.id : '',
      unblockerUserId: blockerUserId,
      unblockedUserId: targetUserId,
    };
    wsGateway.sendToUser(blockerUserId, 'USER_UNBLOCKED', payload);
    wsGateway.sendToUser(targetUserId, 'USER_UNBLOCKED', payload);

    return { success: true };
  }

  /**
   * Reports user for abuse/harassment with auto-quarantine trigger (FR-28).
   * Threshold: >= 2 reports in 24 hours OR >= 3 total reports.
   */
  static reportUser(reporterUserId: string, req: ReportUserRequest): ReportUserResponse {
    if (reporterUserId === req.targetUserId) {
      throw new BadRequestError('Cannot report yourself');
    }

    const targetUser = db.users.get(req.targetUserId);
    if (!targetUser) {
      throw new NotFoundError('Target user not found');
    }

    if (!req.details || req.details.trim().length < 10) {
      throw new BadRequestError('Report details must be at least 10 characters describing the incident');
    }

    const validCategories = [
      'HARASSMENT_OR_ABUSE',
      'SPAM_OR_COMMERCIAL_BROKER',
      'FAKE_PROFILE_IMPERSONATION',
      'MORAL_POLICING_OR_DISCRIMINATION',
    ];
    if (!validCategories.includes(req.category)) {
      throw new BadRequestError(`Invalid report category: ${req.category}`);
    }

    const reportId = crypto.randomUUID();
    const now = new Date();

    db.userReports.push({
      id: reportId,
      reporterUserId,
      reportedUserId: req.targetUserId,
      category: req.category,
      details: req.details.trim(),
      status: 'PENDING_REVIEW',
      createdAt: now,
    });

    // Auto-Quarantine logic
    const reportsForTarget = db.userReports.filter((r) => r.reportedUserId === req.targetUserId);
    const oneDayAgo = new Date(now.getTime() - 24 * 3600 * 1000);
    const recentReports = reportsForTarget.filter((r) => r.createdAt >= oneDayAgo);

    let status: 'PENDING_REVIEW' | 'ACTIONED_QUARANTINE' = 'PENDING_REVIEW';
    let message = 'Report submitted. Thank you for keeping our community safe.';

    if (recentReports.length >= 2 || reportsForTarget.length >= 3) {
      targetUser.status = 'QUARANTINED';
      status = 'ACTIONED_QUARANTINE';
      message = 'User has been automatically quarantined pending administrator review.';

      for (const r of reportsForTarget) {
        if (r.status === 'PENDING_REVIEW') {
          r.status = 'ACTIONED_QUARANTINE';
          r.actionedAt = now;
        }
      }
    }

    return {
      reportId,
      status,
      message,
    };
  }
}
