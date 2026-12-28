/** Query keys of the chat. A pure module: the applications' hooks refresh the chat without importing its code. */
export const chatKeys = {
  all: ["chats"] as const,
  /** The viewer (`me.id`) is part of every key: the answers are theirs. */
  inbox: (viewer: string | undefined) => ["chats", "inbox", viewer] as const,
  detail: (viewer: string | undefined, id: string | null) => ["chats", "detail", viewer, id] as const,
  /** Mutation key: messages on their way, or not sent. */
  outbox: (viewer: string | undefined) => ["chats", "outbox", viewer] as const,
};
