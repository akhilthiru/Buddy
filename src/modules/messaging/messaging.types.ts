export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderUserId: string;
  content: string;
  status: 'SENT' | 'DELIVERED' | 'READ';
  createdAt: string;
  readAt?: string;
  warningNotice?: string;
}

export interface ConversationParticipant {
  id: string;
  displayName: string;
  avatarUrl?: string;
  verificationBadge: string;
  isOnline?: boolean;
  lastSeenAt?: string;
}

export interface ConversationItem {
  id: string;
  participant: ConversationParticipant;
  lastMessage?: ChatMessageItem;
  status: 'ACTIVE' | 'ARCHIVED' | 'TERMINATED';
  lastMessageAt: string;
  unreadCount: number;
  location?: { displayName: string; area: string; city: string };
  distanceKm?: number;
  hasRoom?: boolean;
  roomListing?: any;
  candidate?: any;
}

export interface SendMessageRequest {
  content: string;
}
