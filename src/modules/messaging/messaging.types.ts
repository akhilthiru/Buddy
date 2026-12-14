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
}

export interface ConversationItem {
  id: string;
  matchId: string;
  participant: ConversationParticipant;
  lastMessage?: ChatMessageItem;
  status: 'ACTIVE' | 'ARCHIVED' | 'TERMINATED';
  lastMessageAt: string;
  unreadCount: number;
}

export interface MatchItem {
  id: string;
  matchedUserId: string;
  matchedUserDisplayName: string;
  matchedUserAvatarUrl?: string;
  compatibilityScore: number;
  matchedAt: string;
  conversationId: string;
  age?: number;
  gender?: string;
  occupation?: string;
  collegeOrCompany?: string;
  bio?: string;
  modality?: string;
  preferredGender?: string;
  moveInFlexibility?: string;
  verificationBadge?: string;
  location?: { displayName: string; area: string; city: string };
  distanceKm?: number;
  preferredSuburbs?: string[];
  minBudget?: number;
  maxBudget?: number;
  interests?: string[];
  lifestyle?: Record<string, any>;
  topHighlights?: string[];
  photos?: Array<{ id: string; photoUrl: string; orderIndex?: number; isPrimary?: boolean }>;
  hasRoom?: boolean;
  roomListing?: any;
  candidate?: any;
}

export interface SendMessageRequest {
  content: string;
}
