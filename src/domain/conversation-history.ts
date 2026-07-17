export type ConversationMessage = {
  id?: string;
  role: string;
  content: string;
  createdAt: Date;
};

export function latestMessagesChronologically<T extends ConversationMessage>(
  messagesNewestFirst: T[],
  limit: number,
) {
  return messagesNewestFirst.slice(0, limit).reverse();
}

export function appendCurrentMessageOnce<T extends Pick<ConversationMessage, "role" | "content">>(
  history: T[],
  current: T,
  alreadyPersisted: boolean,
) {
  return alreadyPersisted ? history : [...history, current];
}
